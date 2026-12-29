import { relative, resolve } from 'node:path';
import { everyPhoto, listedValueWarning } from './hidden-photos.js';
import { unreadableValueWarning } from './sidecar-values.js';
import {
  isDefaultGalleryConfig,
  loadGalleryConfigWithWarnings,
  loadSiteConfigWithNotices,
} from './config.js';
import { galleryFolderWarnings } from './gallery-folders.js';
import { orphanedSidecarWarnings } from './orphaned-sidecars.js';
import {
  findUnreadablePhotos,
  validateAllGalleryFormats,
} from './image-validation.js';
import { loadGalleries } from './gallery.js';
import {
  loadAllBlogPosts,
  loadAllPages,
  loadGalleryContent,
  loadHomepageContent,
} from './markdown.js';
import { fileNameWarnings } from './content-file-names.js';
import { heroImageWarnings } from './config-warnings.js';
import { navigationWarnings, resolveNavigation } from './navigation.js';
import { exifListMessage } from './exif.js';
import {
  ErrorWithDetails,
  MessageLayout,
  errorText,
  projectPaths,
  type Message,
} from './messages.js';
import {
  printLines,
  printSuccess,
  type TextOutput,
} from './reporters/plain.js';
import { terminalOutput } from './terminal/output.js';
import type { SlugIndex } from './slugs.js';
import { loadTheme } from './theme.js';
import type { BlogPost, Page } from './types.js';

/**
 * Content validation — fast check without image processing.
 * Validates: config, theme existence, image formats, photo folders against
 * galleries.yaml, photo files, EXIF/sidecars, sidecars without a photo, slug uniqueness, shortcode references,
 * file names of posts and pages, menu links, hero image.
 * Returns whether the content is valid; warnings don't make it invalid.
 */
export async function validateContent(
  projectDir: string,
  out: TextOutput = terminalOutput,
): Promise<boolean> {
  const warnings: Message[] = [];
  const failed: string[] = [];
  const fail = (label: string, error: unknown): void => {
    const msg =
      error instanceof Error ? errorText(error, projectDir) : 'unknown error';
    const details = error instanceof ErrorWithDetails ? error.details : [];
    out.error(
      [
        `  ✗ ${label}: ${msg}`,
        ...details.map((d) => `    ${projectPaths(d, projectDir)}`),
      ].join('\n'),
    );
    failed.push(label);
  };

  out.log('Obscura — validating content…\n');

  // -- 1. Config --
  let siteConfig;
  let galleryConfig;

  try {
    const loaded = await loadSiteConfigWithNotices(projectDir);
    siteConfig = loaded.config;
    warnings.push(...loaded.warnings);
    out.log('  ✓ site.yaml');
  } catch (error: unknown) {
    fail('site.yaml', error);
  }

  try {
    const loaded = await loadGalleryConfigWithWarnings(projectDir);
    galleryConfig = loaded.config;
    warnings.push(...loaded.warnings);
    out.log('  ✓ galleries.yaml');
  } catch (error: unknown) {
    fail('galleries.yaml', error);
  }

  if (!siteConfig || !galleryConfig) {
    printLines(
      out,
      new MessageLayout().lines({
        kind: 'error',
        text: 'Validation failed — config errors must be fixed first.',
      }),
    );
    return false;
  }

  // -- 2. Theme --
  const userThemesDir = resolve(projectDir, 'site', 'themes');
  const builtinThemesDir = resolve(projectDir, 'themes');
  try {
    await loadTheme([userThemesDir, builtinThemesDir], siteConfig.theme);
    out.log(`  ✓ theme "${siteConfig.theme}"`);
  } catch (error: unknown) {
    fail('theme', error);
  }

  // -- 3. Image format validation --
  const photosDir = resolve(projectDir, 'site', 'content', 'photos');
  const gallerySlugs = galleryConfig.galleries.map((g) => g.slug);

  try {
    await validateAllGalleryFormats(photosDir, gallerySlugs);
    out.log('  ✓ image formats');
  } catch (error: unknown) {
    fail('image formats', error);
  }

  // -- 3b. Folders and galleries.yaml entries that don't line up (warn) --
  warnings.push(
    ...(await galleryFolderWarnings(photosDir, gallerySlugs, {
      checkMissingFolders: !isDefaultGalleryConfig(galleryConfig),
    })),
  );

  // -- 3c. Sidecars whose photo is gone (warn) --
  warnings.push(...(await orphanedSidecarWarnings(photosDir, gallerySlugs)));

  // -- 4. Galleries (EXIF + sidecars + slug uniqueness) --
  let slugIndex: SlugIndex | undefined;
  try {
    const {
      galleries,
      slugIndex: index,
      warnings: galleryWarnings,
      listedWarnings,
      valueWarnings,
    } = await loadGalleries(photosDir, galleryConfig.galleries);
    slugIndex = index;
    out.log(
      `  ✓ galleries (${String(gallerySlugs.length)} configured, ${String(index.size)} photos indexed)`,
    );
    const exif = exifListMessage(galleryWarnings, projectDir);
    if (exif) warnings.push(exif);
    // Like the build: a listed value it can't read keeps the photo listed
    for (const { path, value } of listedWarnings) {
      warnings.push(listedValueWarning(relative(projectDir, path), value));
    }
    for (const { path, value } of valueWarnings) {
      warnings.push(unreadableValueWarning(relative(projectDir, path), value));
    }
    const photos = galleries.flatMap((g) => everyPhoto(g));
    const unreadable = await findUnreadablePhotos(
      photos.map((p) => p.sourcePath),
    );
    for (const error of unreadable) fail('photo files', error);
    if (unreadable.length === 0) out.log('  ✓ photo files');
  } catch (error: unknown) {
    fail('galleries', error);
  }

  // -- 4a. Hero image (warn) --
  if (slugIndex) {
    warnings.push(...heroImageWarnings(siteConfig.hero_image, slugIndex));
  }

  // -- 4b. Gallery texts (shortcode resolution) --
  // Shortcodes can only be checked against the loaded galleries
  if (slugIndex) {
    try {
      await loadGalleryContent(photosDir, slugIndex, '');
      for (const slug of gallerySlugs) {
        await loadGalleryContent(resolve(photosDir, slug), slugIndex, '');
      }
      out.log('  ✓ gallery texts');
    } catch (error: unknown) {
      fail('gallery texts', error);
    }
  } else {
    out.error('  ✗ gallery texts: not checked, fix the galleries first');
  }

  // -- 5. Blog posts (shortcode resolution) --
  const postsDir = resolve(projectDir, 'site', 'content', 'posts');
  let posts: readonly BlogPost[] = [];
  try {
    if (slugIndex) {
      posts = await loadAllBlogPosts(postsDir, slugIndex, '');
      out.log(`  ✓ blog posts (${String(posts.length)})`);
    } else {
      out.error('  ✗ blog posts: not checked, fix the galleries first');
    }
  } catch (error: unknown) {
    fail('blog posts', error);
  }

  // -- 6. Pages and homepage text (shortcode resolution) --
  const pagesDir = resolve(projectDir, 'site', 'content', 'pages');
  let pages: readonly Page[] = [];
  try {
    if (slugIndex) {
      pages = await loadAllPages(pagesDir, slugIndex, '');
      await loadHomepageContent(pagesDir, slugIndex, '');
      out.log(`  ✓ pages (${String(pages.length)})`);
    } else {
      out.error('  ✗ pages: not checked, fix the galleries first');
    }
  } catch (error: unknown) {
    fail('pages', error);
  }

  // -- 6a. Links in the menu --
  if (slugIndex && !failed.includes('pages')) {
    try {
      resolveNavigation(siteConfig, pages);
      warnings.push(...navigationWarnings(siteConfig, pages));
      out.log('  ✓ navigation');
    } catch (error: unknown) {
      fail('navigation', error);
    }
  } else {
    out.error('  ✗ navigation: not checked, fix the pages first');
  }

  // -- 6b. File names that make awkward URLs or clash with a section (warn) --
  warnings.push(...fileNameWarnings(posts, pages));

  // -- Summary --
  // Warnings and the verdict through the same layout as a build
  const layout = new MessageLayout();
  for (const w of warnings) printLines(out, layout.lines(w));

  if (failed.length > 0) {
    printLines(
      out,
      layout.lines({ kind: 'error', text: 'Validation failed.' }),
    );
    return false;
  }
  printLines(out, layout.gap());
  printSuccess(out, '✓ All content valid.');
  return true;
}
