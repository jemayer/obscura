import { existsSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { loadSiteConfigWithNotices, loadGalleryConfig } from './config.js';
import { generateAllSidecars } from './sidecar.js';
import { validateAllGalleryFormats } from './image-validation.js';
import { loadGalleries } from './gallery.js';
import {
  loadAllBlogPosts,
  loadAllPages,
  loadHomepageContent,
  loadGalleryContent,
} from './markdown.js';
import { buildCrossReferenceGraph } from './crossref.js';
import { buildTagPages } from './tags.js';
import { buildLocationPages } from './locations.js';
import { processAllPhotosWithCache } from './image-cache.js';
import { formatExifWarnings } from './exif.js';
import { loadTheme, copyThemeAssets } from './theme.js';
import { copyPhotoSwipeAssets } from './photoswipe.js';
import { createRenderingEngine, renderAll } from './rendering.js';
import type { BuildContext, Gallery, Photo } from './types.js';
import { findSlugCollisions } from './slugs.js';
import { formatPrunedImages, pruneOrphanedImages } from './image-prune.js';

// ---------------------------------------------------------------------------
// Build result
// ---------------------------------------------------------------------------

export interface BuildResult {
  readonly success: boolean;
  readonly warnings: readonly string[];
  /** Informational lines, e.g. that the site language fell back to `en`. */
  readonly notices: readonly string[];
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
}

export async function build(
  projectDir: string,
  options: BuildOptions = {},
): Promise<BuildResult> {
  const startTime = performance.now();
  const warnings: string[] = [];

  // -- 1. Load configuration --
  const { config: siteConfig, notices } =
    await loadSiteConfigWithNotices(projectDir);
  const galleryConfig = await loadGalleryConfig(projectDir);

  // -- 2. Resolve directories --
  const siteDir = resolve(projectDir, 'site');
  const photosDir = resolve(siteDir, 'content', 'photos');
  const postsDir = resolve(siteDir, 'content', 'posts');
  const pagesDir = resolve(siteDir, 'content', 'pages');
  const userThemesDir = resolve(siteDir, 'themes');
  const builtinThemesDir = resolve(projectDir, 'themes');
  const distDir = resolve(projectDir, 'dist');

  // -- 3. Clean dist --
  if (options.clean) {
    // Full wipe: remove dist/ and .cache/ entirely
    await rm(distDir, { recursive: true, force: true });
    await rm(resolve(projectDir, '.cache'), { recursive: true, force: true });
    await mkdir(distDir, { recursive: true });
  } else {
    // Incremental: preserve dist/assets/images/ for cache hits
    const imagesDir = resolve(distDir, 'assets', 'images');
    try {
      const entries = await readdir(distDir);
      for (const entry of entries) {
        if (entry === 'assets') continue;
        await rm(resolve(distDir, entry), { recursive: true, force: true });
      }
      // Clean non-image assets (theme, vendor) but keep images/
      const assetsDir = resolve(distDir, 'assets');
      const assetEntries = await readdir(assetsDir);
      for (const entry of assetEntries) {
        if (entry === 'images') continue;
        await rm(resolve(assetsDir, entry), { recursive: true, force: true });
      }
    } catch {
      // dist/ doesn't exist yet — that's fine
    }
    await mkdir(imagesDir, { recursive: true });
  }

  // -- 4. Validate image formats (hard error on unsupported) --
  const gallerySlugs = galleryConfig.galleries.map((g) => g.slug);
  await validateAllGalleryFormats(photosDir, gallerySlugs);

  // -- 5. Generate sidecars for photos without them --
  const sidecarResult = await generateAllSidecars(photosDir, gallerySlugs);
  if (sidecarResult.warnings.length > 0) {
    warnings.push(formatExifWarnings(sidecarResult.warnings));
  }

  // -- 6. Load galleries (EXIF + sidecars → metadata, slug index) --
  const {
    galleries,
    slugIndex,
    warnings: galleryWarnings,
  } = await loadGalleries(
    photosDir,
    galleryConfig.galleries,
    siteConfig.license,
    siteConfig.default_photographer ?? '',
  );
  if (galleryWarnings.length > 0) {
    warnings.push(formatExifWarnings(galleryWarnings));
  }

  // -- 6b. Load optional gallery markdown content --
  const galleriesWithContent: Gallery[] = [];
  for (const gallery of galleries) {
    const galleryDir = resolve(photosDir, gallery.slug);
    const renderedContent = await loadGalleryContent(
      galleryDir,
      siteConfig.base_path,
    );
    if (renderedContent !== undefined) {
      galleriesWithContent.push({ ...gallery, renderedContent });
    } else {
      galleriesWithContent.push(gallery);
    }
  }

  // -- 6c. Load optional gallery index markdown content --
  const galleryIndexContent = await loadGalleryContent(
    photosDir,
    siteConfig.base_path,
  );

  // -- 7. Load blog posts (with shortcode resolution) --
  const posts = await loadAllBlogPosts(
    postsDir,
    slugIndex,
    siteConfig.base_path,
  );

  // -- 8. Load pages and optional homepage content --
  const pages = await loadAllPages(pagesDir, siteConfig.base_path);
  const homepageContent = await loadHomepageContent(
    pagesDir,
    siteConfig.base_path,
  );

  // -- 9. Build cross-reference graph --
  const crossReferences = buildCrossReferenceGraph(posts);

  // -- 10. Process images (resize, WebP, thumbnails, with cache) --
  const allPhotos = galleriesWithContent.flatMap((g) =>
    g.photos.map((p) => ({
      slug: p.slug,
      gallerySlug: p.gallerySlug,
      sourcePath: p.sourcePath,
    })),
  );
  const imageResults = await processAllPhotosWithCache(
    allPhotos,
    projectDir,
    distDir,
    siteConfig.images,
  );

  // -- 11. Attach image variants back to photos --
  const galleriesWithImages: Gallery[] = galleriesWithContent.map(
    (gallery) => ({
      ...gallery,
      photos: gallery.photos.map((photo): Photo => {
        const result = imageResults.get(photo.slug);
        if (result) {
          return {
            ...photo,
            variants: result.variants,
            thumbnailPath: result.thumbnailPath,
          };
        }
        return photo;
      }),
    }),
  );

  // -- 12. Load theme and copy assets --
  const theme = await loadTheme(
    [userThemesDir, builtinThemesDir],
    siteConfig.theme,
  );
  await copyThemeAssets(theme, distDir);
  await copyPhotoSwipeAssets(distDir);

  // -- 12b. Copy user logo files if present --
  const contentImagesDir = resolve(siteDir, 'content', 'images');
  const logoLightSrc = resolve(contentImagesDir, 'logo-light.svg');
  const logoDarkSrc = resolve(contentImagesDir, 'logo-dark.svg');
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

  // -- 12c. Remove images no current photo produced --
  // Incremental builds keep dist/assets/images/ for cache hits, so images of
  // deleted, renamed or moved photos would otherwise linger and be deployed.
  const producedImages = [...imageResults.values()].flatMap((r) => [
    ...r.variants.map((v) => v.path),
    r.thumbnailPath,
  ]);
  const copiedLogos = [logoLightSrc, logoDarkSrc]
    .filter((src) => existsSync(src))
    .map((src) => `/assets/images/${basename(src)}`);
  const prunedImages = await pruneOrphanedImages(distDir, [
    ...producedImages,
    ...copiedLogos,
  ]);
  for (const line of formatPrunedImages(prunedImages)) console.log(line);

  // -- 13. Render all pages --
  const engine = createRenderingEngine(theme.templatesDir, siteConfig);
  engine.env.addGlobal('has_logo_light', existsSync(logoLightSrc));
  engine.env.addGlobal('has_logo_dark', existsSync(logoDarkSrc));

  // -- Build tag pages --
  const tagPages = buildTagPages(galleriesWithImages);

  // -- Build location pages --
  const locationPages = buildLocationPages(galleriesWithImages);

  // -- Warn about outdated photo slugs and spellings sharing a page (ADR-019) --
  if (siteConfig.hero_image !== undefined) {
    try {
      // Records the alias if hero_image uses an outdated slug; an unknown
      // hero_image falls back to auto-selection when rendering.
      slugIndex.resolve(siteConfig.hero_image);
    } catch {
      // Not found: handled by selectHeroImage
    }
  }
  warnings.push(...slugIndex.outdatedSlugWarnings());
  const builtPhotos = galleriesWithImages.flatMap((g) => g.photos);
  for (const [kind, values] of [
    ['Tags', builtPhotos.flatMap((p) => p.metadata.tags)],
    ['Locations', builtPhotos.map((p) => p.metadata.location).filter(Boolean)],
  ] as const) {
    for (const spellings of findSlugCollisions(values)) {
      warnings.push(
        `${kind} ${spellings.map((s) => `"${s}"`).join(' and ')} have the same URL and are shown on one page. ` +
          'Use one spelling if they are meant to be the same; otherwise rename one.',
      );
    }
  }

  const buildContext: BuildContext = {
    siteConfig,
    galleries: galleriesWithImages,
    posts,
    pages,
    crossReferences,
    tagPages,
    locationPages,
    homepageContent,
    galleryIndexContent,
  };

  await renderAll(engine, buildContext, distDir);

  // -- 14. Count output --
  const photoCount = galleriesWithImages.reduce(
    (sum, g) => sum + g.photos.length,
    0,
  );
  // Pages: homepage + gallery index + galleries + photos + blog index + posts + pages + 404 + feed + sitemap
  const listedGalleries = galleriesWithImages.filter((g) => g.listed);
  const pageCount =
    1 + // homepage
    1 + // gallery index
    listedGalleries.length + // gallery pages
    photoCount + // photo permalinks
    1 + // blog index
    posts.length + // blog posts
    pages.length + // pages
    (tagPages.length > 0 ? 1 + tagPages.length : 0) + // tag index + tag pages
    (locationPages.length > 0 ? 1 + locationPages.length : 0) + // location index + location pages
    1 + // 404
    1 + // feed.xml
    1; // sitemap.xml

  const durationMs = Math.round(performance.now() - startTime);

  return {
    success: true,
    warnings,
    notices,
    pageCount,
    photoCount,
    durationMs,
    prunedImages,
  };
}
