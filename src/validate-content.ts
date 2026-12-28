import { relative, resolve } from 'node:path';
import { listedValueWarning } from './hidden-photos.js';
import {
  isDefaultGalleryConfig,
  loadGalleryConfigWithWarnings,
  loadSiteConfigWithNotices,
} from './config.js';
import { galleryFolderWarnings } from './gallery-folders.js';
import { orphanedSidecarWarnings } from './orphaned-sidecars.js';
import { validateAllGalleryFormats } from './image-validation.js';
import { loadGalleries } from './gallery.js';
import { loadAllBlogPosts, loadAllPages } from './markdown.js';
import { exifListMessage } from './exif.js';
import { UnreadableSidecarsError } from './metadata.js';
import { MessageLayout, type Message } from './messages.js';
import { printLines, type TextOutput } from './reporters/plain.js';
import type { SlugIndex } from './slugs.js';
import { loadTheme } from './theme.js';

/**
 * Content validation — fast check without image processing.
 * Validates: config, theme existence, image formats, photo folders against
 * galleries.yaml, EXIF/sidecars, sidecars without a photo, slug uniqueness, shortcode references.
 * Returns whether the content is valid; warnings don't make it invalid.
 */
export async function validateContent(
  projectDir: string,
  out: TextOutput = console,
): Promise<boolean> {
  const warnings: Message[] = [];
  let hasErrors = false;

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
    const msg = error instanceof Error ? error.message : 'unknown error';
    out.error(`  ✗ site.yaml: ${msg}`);
    hasErrors = true;
  }

  try {
    const loaded = await loadGalleryConfigWithWarnings(projectDir);
    galleryConfig = loaded.config;
    warnings.push(...loaded.warnings);
    out.log('  ✓ galleries.yaml');
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown error';
    out.error(`  ✗ galleries.yaml: ${msg}`);
    hasErrors = true;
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
    const msg = error instanceof Error ? error.message : 'unknown error';
    out.error(`  ✗ theme: ${msg}`);
    hasErrors = true;
  }

  // -- 3. Image format validation --
  const photosDir = resolve(projectDir, 'site', 'content', 'photos');
  const gallerySlugs = galleryConfig.galleries.map((g) => g.slug);

  try {
    await validateAllGalleryFormats(photosDir, gallerySlugs);
    out.log('  ✓ image formats');
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown error';
    out.error(`  ✗ image formats: ${msg}`);
    hasErrors = true;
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
      slugIndex: index,
      warnings: galleryWarnings,
      listedWarnings,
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
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown error';
    const details =
      error instanceof UnreadableSidecarsError ? error.details : [];
    out.error(
      [`  ✗ galleries: ${msg}`, ...details.map((d) => `    ${d}`)].join('\n'),
    );
    hasErrors = true;
  }

  // -- 5. Blog posts (shortcode resolution) --
  const postsDir = resolve(projectDir, 'site', 'content', 'posts');
  try {
    if (slugIndex) {
      const posts = await loadAllBlogPosts(postsDir, slugIndex, '');
      out.log(`  ✓ blog posts (${String(posts.length)})`);
    } else {
      // Shortcodes can only be checked against the loaded galleries
      out.error('  ✗ blog posts: not checked, fix the galleries first');
    }
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown error';
    out.error(`  ✗ blog posts: ${msg}`);
    hasErrors = true;
  }

  // -- 6. Pages --
  const pagesDir = resolve(projectDir, 'site', 'content', 'pages');
  try {
    const pages = await loadAllPages(pagesDir, '');
    out.log(`  ✓ pages (${String(pages.length)})`);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown error';
    out.error(`  ✗ pages: ${msg}`);
    hasErrors = true;
  }

  // -- Summary --
  // Warnings and the verdict through the same layout as a build
  const layout = new MessageLayout();
  for (const w of warnings) printLines(out, layout.lines(w));

  if (hasErrors) {
    printLines(
      out,
      layout.lines({ kind: 'error', text: 'Validation failed.' }),
    );
    return false;
  }
  printLines(out, layout.gap());
  out.log('✓ All content valid.');
  return true;
}
