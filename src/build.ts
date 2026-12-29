import { existsSync } from 'node:fs';
import { basename, relative, resolve } from 'node:path';
import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import {
  imageConfigWarnings,
  isDefaultGalleryConfig,
  loadSiteConfigWithNotices,
  loadGalleryConfigWithWarnings,
} from './config.js';
import { galleryFolderWarnings } from './gallery-folders.js';
import { orphanedSidecarWarnings } from './orphaned-sidecars.js';
import { everyPhoto, listedValueWarning } from './hidden-photos.js';
import { unreadableValueWarning } from './sidecar-values.js';
import { stage, type BuildEventSink } from './build-events.js';
import { generateAllSidecars } from './sidecar.js';
import { validateAllGalleryFormats } from './image-validation.js';
import { loadGalleries } from './gallery.js';
import {
  loadAllBlogPosts,
  loadAllPages,
  loadHomepageContent,
  loadGalleryContent,
} from './markdown.js';
import { fileNameWarnings } from './content-file-names.js';
import { buildCrossReferenceGraph } from './crossref.js';
import { buildTagPages } from './tags.js';
import { buildLocationPages } from './locations.js';
import { processAllPhotosWithCache } from './image-cache.js';
import type { ExifWarning } from './exif.js';
import { loadTheme, copyThemeAssets } from './theme.js';
import { copyPhotoSwipeAssets } from './photoswipe.js';
import { navigationWarnings, resolveNavigation } from './navigation.js';
import { heroImageWarnings } from './config-warnings.js';
import { createRenderingEngine, renderAll } from './rendering.js';
import type { BuildContext, Gallery, Photo } from './types.js';
import { findSlugCollisions, slugCollisionWarning } from './slugs.js';
import { pruneOrphanedImages } from './image-prune.js';
import type { Message } from './messages.js';

// ---------------------------------------------------------------------------
// Build result
// ---------------------------------------------------------------------------

export interface BuildResult {
  readonly success: boolean;
  /**
   * Shown once the build is done: notices (e.g. that the site language fell
   * back to `en`), then warnings that need the whole build (slug collisions,
   * outdated slugs).
   */
  readonly messages: readonly Message[];
  /** Photos with incomplete EXIF data, one entry per photo. */
  readonly exifWarnings: readonly ExifWarning[];
  readonly pageCount: number;
  readonly photoCount: number;
  readonly durationMs: number;
  /** Image files removed from dist/assets/images/, relative to dist/. */
  readonly prunedImages: readonly string[];
}

// ---------------------------------------------------------------------------
// Full build pipeline
// ---------------------------------------------------------------------------

export interface BuildOptions {
  readonly clean?: boolean;
  /** Receives progress events; the build itself never prints (ADR-021). */
  readonly onEvent?: BuildEventSink;
}

/**
 * Empty dist/ except for assets/images/, which the image cache relies on and
 * pruneOrphanedImages() tidies.
 */
async function clearAllButImages(distDir: string): Promise<void> {
  const clear = async (dir: string, keep: string): Promise<void> => {
    if (!existsSync(dir)) return;
    for (const entry of await readdir(dir)) {
      if (entry === keep) continue;
      await rm(resolve(dir, entry), { recursive: true, force: true });
    }
  };
  await clear(distDir, 'assets');
  await clear(resolve(distDir, 'assets'), 'images');
  await mkdir(resolve(distDir, 'assets', 'images'), { recursive: true });
}

export async function build(
  projectDir: string,
  options: BuildOptions = {},
): Promise<BuildResult> {
  const startTime = performance.now();
  const warnings: Message[] = [];
  const exifWarnings: ExifWarning[] = [];
  const emit: BuildEventSink = options.onEvent ?? (() => undefined);

  // -- 1–2. Load configuration, resolve directories --
  const { siteConfig, notices, galleryConfig } = await stage(
    emit,
    'config',
    async () => {
      const loaded = await loadSiteConfigWithNotices(projectDir);
      for (const message of [
        ...loaded.warnings,
        ...imageConfigWarnings(loaded.config.images),
      ]) {
        emit({ type: 'message', message });
      }
      const galleries = await loadGalleryConfigWithWarnings(projectDir);
      for (const message of galleries.warnings) {
        emit({ type: 'message', message });
      }
      return {
        siteConfig: loaded.config,
        notices: loaded.notices,
        galleryConfig: galleries.config,
      };
    },
  );
  const siteDir = resolve(projectDir, 'site');
  const photosDir = resolve(siteDir, 'content', 'photos');
  const postsDir = resolve(siteDir, 'content', 'posts');
  const pagesDir = resolve(siteDir, 'content', 'pages');
  const userThemesDir = resolve(siteDir, 'themes');
  const builtinThemesDir = resolve(projectDir, 'themes');
  const distDir = resolve(projectDir, 'dist');
  const gallerySlugs = galleryConfig.galleries.map((g) => g.slug);

  const theme = await stage(emit, 'validate', async () => {
    // -- 3. Load the theme --
    // Early, like every check: nothing in dist/ is touched until the content
    // is known to be good, so a failed build keeps the last site
    // (obscura-f9m9).
    const loadedTheme = await loadTheme(
      [userThemesDir, builtinThemesDir],
      siteConfig.theme,
    );

    // -- 4. Validate image formats (hard error on unsupported) --
    await validateAllGalleryFormats(photosDir, gallerySlugs);

    // -- 4b. Folders and galleries.yaml entries that don't line up (warn) --
    const folderWarnings = await galleryFolderWarnings(
      photosDir,
      gallerySlugs,
      {
        checkMissingFolders: !isDefaultGalleryConfig(galleryConfig),
      },
    );
    for (const message of folderWarnings) emit({ type: 'message', message });
    return loadedTheme;
  });

  // -- 5. Generate sidecars for photos without them --
  await stage(emit, 'sidecars', async () => {
    await generateAllSidecars(
      photosDir,
      gallerySlugs,
      siteConfig.read_gps_from_files,
    );

    // -- 5b. Sidecars whose photo is gone, e.g. renamed (warn) --
    for (const message of await orphanedSidecarWarnings(
      photosDir,
      gallerySlugs,
    )) {
      emit({ type: 'message', message });
    }
  });

  const { slugIndex, galleriesWithContent, galleryIndexContent } = await stage(
    emit,
    'galleries',
    async () => {
      // -- 6. Load galleries (EXIF + sidecars → metadata, slug index) --
      const loaded = await loadGalleries(
        photosDir,
        galleryConfig.galleries,
        siteConfig.license,
        siteConfig.default_photographer ?? '',
      );
      exifWarnings.push(...loaded.warnings);
      for (const { path, value } of loaded.listedWarnings) {
        emit({
          type: 'message',
          message: listedValueWarning(relative(projectDir, path), value),
        });
      }
      for (const { path, value } of loaded.valueWarnings) {
        emit({
          type: 'message',
          message: unreadableValueWarning(relative(projectDir, path), value),
        });
      }

      // -- 6b. Load optional gallery markdown content --
      const withContent: Gallery[] = [];
      for (const gallery of loaded.galleries) {
        const galleryDir = resolve(photosDir, gallery.slug);
        const renderedContent = await loadGalleryContent(
          galleryDir,
          loaded.slugIndex,
          siteConfig.base_path,
        );
        if (renderedContent !== undefined) {
          withContent.push({ ...gallery, renderedContent });
        } else {
          withContent.push(gallery);
        }
      }

      // -- 6c. Load optional gallery index markdown content --
      const indexContent = await loadGalleryContent(
        photosDir,
        loaded.slugIndex,
        siteConfig.base_path,
      );
      return {
        slugIndex: loaded.slugIndex,
        galleriesWithContent: withContent,
        galleryIndexContent: indexContent,
      };
    },
  );

  // -- 7. Load blog posts (with shortcode resolution) --
  const posts = await stage(emit, 'posts', () =>
    loadAllBlogPosts(postsDir, slugIndex, siteConfig.base_path),
  );

  // -- 8–9. Load pages, optional homepage content, cross-references --
  const { pages, homepageContent, crossReferences } = await stage(
    emit,
    'pages',
    async () => {
      const loaded = await loadAllPages(
        pagesDir,
        slugIndex,
        siteConfig.base_path,
      );
      // -- 8b. File names that make awkward URLs or clash with a section (warn) --
      for (const message of fileNameWarnings(posts, loaded)) {
        emit({ type: 'message', message });
      }
      // -- 8c. Links in the menu (hard error on a missing page) --
      resolveNavigation(siteConfig, loaded);
      for (const message of navigationWarnings(siteConfig, loaded)) {
        emit({ type: 'message', message });
      }
      return {
        pages: loaded,
        homepageContent: await loadHomepageContent(
          pagesDir,
          slugIndex,
          siteConfig.base_path,
        ),
        crossReferences: buildCrossReferenceGraph(posts),
      };
    },
  );

  const { imageResults, galleriesWithImages } = await stage(
    emit,
    'images',
    async () => {
      // -- 9b. Clean build: wipe dist/ and .cache/ --
      if (options.clean) {
        await rm(distDir, { recursive: true, force: true });
        await rm(resolve(projectDir, '.cache'), {
          recursive: true,
          force: true,
        });
      }

      // -- 10. Process images (resize, WebP, thumbnails, with cache) --
      const allPhotos = galleriesWithContent.flatMap((g) =>
        everyPhoto(g).map((p) => ({
          slug: p.slug,
          gallerySlug: p.gallerySlug,
          sourcePath: p.sourcePath,
        })),
      );
      const results = await processAllPhotosWithCache(
        allPhotos,
        projectDir,
        distDir,
        siteConfig.images,
        emit,
      );

      // -- 11. Attach image variants back to photos --
      const withVariants = (photo: Photo): Photo => {
        const result = results.get(photo.slug);
        if (!result) return photo;
        return {
          ...photo,
          variants: result.variants,
          thumbnailPath: result.thumbnailPath,
        };
      };
      const withImages: Gallery[] = galleriesWithContent.map((gallery) => ({
        ...gallery,
        photos: gallery.photos.map(withVariants),
        ...(gallery.hiddenPhotos
          ? { hiddenPhotos: gallery.hiddenPhotos.map(withVariants) }
          : {}),
      }));
      return { imageResults: results, galleriesWithImages: withImages };
    },
  );

  const contentImagesDir = resolve(siteDir, 'content', 'images');
  const logoLightSrc = resolve(contentImagesDir, 'logo-light.svg');
  const logoDarkSrc = resolve(contentImagesDir, 'logo-dark.svg');

  await stage(emit, 'assets', async () => {
    // -- 12. Replace the last build's pages and assets --
    await clearAllButImages(distDir);
    await copyThemeAssets(theme, distDir);
    await copyPhotoSwipeAssets(distDir);

    // -- 12b. Copy user logo files if present --
    const hasLogo = existsSync(logoLightSrc) || existsSync(logoDarkSrc);
    if (hasLogo) {
      const logoDestDir = resolve(distDir, 'assets', 'images');
      await mkdir(logoDestDir, { recursive: true });
      if (existsSync(logoLightSrc)) {
        await cp(logoLightSrc, resolve(logoDestDir, 'logo-light.svg'));
      }
      if (existsSync(logoDarkSrc)) {
        await cp(logoDarkSrc, resolve(logoDestDir, 'logo-dark.svg'));
      }
    }
  });

  // -- 12c. Remove images no current photo produced --
  // Incremental builds keep dist/assets/images/ for cache hits, so images of
  // deleted, renamed or moved photos would otherwise linger and be deployed.
  const prunedImages = await stage(emit, 'prune', async () => {
    const producedImages = [...imageResults.values()].flatMap((r) => [
      ...r.variants.map((v) => v.path),
      r.thumbnailPath,
    ]);
    const copiedLogos = [logoLightSrc, logoDarkSrc]
      .filter((src) => existsSync(src))
      .map((src) => `/assets/images/${basename(src)}`);
    const pruned = await pruneOrphanedImages(distDir, [
      ...producedImages,
      ...copiedLogos,
    ]);
    if (pruned.length > 0) emit({ type: 'pruned', files: pruned });
    return pruned;
  });

  const { tagPages, locationPages } = await stage(emit, 'render', async () => {
    // -- 13. Render all pages --
    const engine = createRenderingEngine(theme.templatesDir, siteConfig);
    engine.env.addGlobal('has_logo_light', existsSync(logoLightSrc));
    engine.env.addGlobal('has_logo_dark', existsSync(logoDarkSrc));

    // -- Tag and location pages, from the photos the galleries show: a
    // hidden photo is in no list (obscura-cgf1) --
    const tags = buildTagPages(galleriesWithImages);
    const locations = buildLocationPages(galleriesWithImages);

    // -- Warn about outdated photo slugs and spellings sharing a page (ADR-019) --
    // Also records the alias if hero_image uses an outdated slug
    warnings.push(...heroImageWarnings(siteConfig.hero_image, slugIndex));
    warnings.push(...slugIndex.outdatedSlugWarnings());
    // Hidden photos get no tag or location pages, so they can't share one
    const builtPhotos = galleriesWithImages.flatMap((g) => g.photos);
    for (const [kind, values] of [
      ['Tags', builtPhotos.flatMap((p) => p.metadata.tags)],
      [
        'Locations',
        builtPhotos.map((p) => p.metadata.location).filter(Boolean),
      ],
    ] as const) {
      for (const spellings of findSlugCollisions(values)) {
        warnings.push(slugCollisionWarning(kind, spellings));
      }
    }

    const buildContext: BuildContext = {
      siteConfig,
      galleries: galleriesWithImages,
      posts,
      pages,
      crossReferences,
      tagPages: tags,
      locationPages: locations,
      homepageContent,
      galleryIndexContent,
    };

    await renderAll(engine, buildContext, distDir);
    return { tagPages: tags, locationPages: locations };
  });

  // -- 14. Count output --
  const photoCount = galleriesWithImages.reduce(
    (sum, g) => sum + everyPhoto(g).length,
    0,
  );
  // Every HTML page; feed.xml and sitemap.xml aren't pages
  const pageCount =
    1 + // homepage
    1 + // gallery index
    galleriesWithImages.length + // gallery pages, unlisted ones too
    photoCount + // photo permalinks
    1 + // blog index
    posts.length + // blog posts
    pages.length + // pages
    (tagPages.length > 0 ? 1 + tagPages.length : 0) + // tag index + tag pages
    (locationPages.length > 0 ? 1 + locationPages.length : 0) + // location index + location pages
    1; // 404

  const durationMs = Math.round(performance.now() - startTime);

  return {
    success: true,
    messages: [...notices, ...warnings],
    exifWarnings,
    pageCount,
    photoCount,
    durationMs,
    prunedImages,
  };
}
