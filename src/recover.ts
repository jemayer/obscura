import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { readdir, writeFile, mkdir } from 'node:fs/promises';
import { fetchText } from './recover/fetch.js';
import { identifyFromHtml } from './recover/identify.js';
import {
  categoriseSitemap,
  gallerySlugsFromPhotoUrls,
} from './recover/sitemap.js';
import { photoUrlsToRecover } from './recover/photo-shortcodes.js';
import { parseHomepage } from './recover/parse-site.js';
import {
  parseGalleryPage,
  parseGalleryIndex,
  parseGalleryContent,
} from './recover/parse-gallery.js';
import { parsePhotoPage } from './recover/parse-photo.js';
import { parseBlogPost } from './recover/parse-post.js';
import { parsePage, parseHomepageIntro } from './recover/parse-page.js';
import { downloadImage } from './recover/download-image.js';
import {
  writeSiteConfig,
  writeGalleriesConfig,
  writeGalleryIndexContent,
  writeSidecar,
  writePost,
  writePage,
} from './recover/write.js';
import { formatReport, unlistedGalleryWarning } from './recover/report.js';
import { hoistCommonFields } from './recover/hoist.js';
import type { RecoveryWarning } from './recover/types.js';
import type { GalleryEntry, PhotoMetadata } from './types.js';

interface CliArgs {
  readonly url: string;
  readonly targetDir: string;
  readonly force: boolean;
}

function parseArgs(argv: readonly string[]): CliArgs {
  const positional: string[] = [];
  let force = false;
  for (const arg of argv) {
    if (arg === '--force') force = true;
    else positional.push(arg);
  }
  const [url, targetDirArg] = positional;
  if (url === undefined) {
    throw new Error('usage: npm run recover -- <url> [target-dir] [--force]');
  }
  const targetDir = resolve(targetDirArg ?? process.cwd());
  return { url, targetDir, force };
}

async function targetIsEmpty(targetDir: string): Promise<boolean> {
  const sitePath = resolve(targetDir, 'site');
  if (!existsSync(sitePath)) return true;
  const entries = await readdir(sitePath);
  return entries.length === 0;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  console.log(`Obscura — recovering ${args.url}`);
  console.log(`Target:   ${args.targetDir}`);

  if (!args.force && !(await targetIsEmpty(args.targetDir))) {
    console.error(
      'Error: site/ already exists and is non-empty in the target directory.',
    );
    console.error('Pass --force to overwrite.');
    process.exit(1);
  }

  const allWarnings: RecoveryWarning[] = [];

  const landingHtml = await fetchText(args.url);
  const identity = identifyFromHtml(landingHtml);
  allWarnings.push(...identity.warnings);
  console.log(
    `  Identified Obscura ${identity.version ?? '(unknown)'} / theme=${identity.theme}`,
  );

  const homepageParse = parseHomepage(landingHtml, identity.theme);
  allWarnings.push(...homepageParse.warnings);
  const siteConfig = homepageParse.value;
  const baseUrl = siteConfig.base_url;

  // Homepage intro content (site/content/pages/index.md), if present
  const homepageIntro = parseHomepageIntro(landingHtml);
  if (homepageIntro) {
    allWarnings.push(...homepageIntro.warnings);
    await writePage(args.targetDir, homepageIntro.value);
  }

  const sitemapXml = await fetchText(`${baseUrl}/sitemap.xml`);
  const urls = categoriseSitemap(sitemapXml, baseUrl);
  console.log(
    `  Sitemap: ${String(urls.galleries.length)} galleries, ${String(urls.photos.length)} photos, ${String(urls.posts.length)} posts, ${String(urls.pages.length)} pages`,
  );

  // Posts and pages first: the photo pages they link to are recovered too.
  // Photos of unlisted galleries aren't in the sitemap (obscura-1ccc), so a
  // linked one is found this way; one linked from nowhere can't be.
  const fetchAll = async (
    list: readonly string[],
    category: 'post' | 'page',
  ): Promise<Map<string, string>> => {
    const fetched = new Map<string, string>();
    for (const url of list) {
      try {
        fetched.set(url, await fetchText(url));
      } catch (e) {
        allWarnings.push({
          category,
          subject: url,
          message: `failed to fetch: ${e instanceof Error ? e.message : String(e)}`,
        });
      }
    }
    return fetched;
  };
  const postHtml = await fetchAll(urls.posts, 'post');
  const pageHtml = await fetchAll(urls.pages, 'page');
  // The homepage resolves against base_url, like the sitemap's URLs, even
  // when recovery started from another origin (www., http://)
  const photoUrls = photoUrlsToRecover({
    baseUrl,
    sitemapPhotos: urls.photos,
    pages: [[`${baseUrl}/`, landingHtml], ...postHtml, ...pageHtml],
    heroImage: siteConfig.hero_image,
  });
  if (photoUrls.length > urls.photos.length) {
    console.log(
      `  Linked from posts, pages and the homepage: ${String(photoUrls.length - urls.photos.length)} more photos`,
    );
  }

  const listedSlugs = urls.galleryIndex
    ? parseGalleryIndex(await fetchText(urls.galleryIndex), baseUrl)
    : new Set<string>();

  const galleries: GalleryEntry[] = [];
  const parsedSlugs = new Set<string>();
  for (const url of urls.galleries) {
    try {
      const html = await fetchText(url);
      const parsed = parseGalleryPage(html, url, listedSlugs);
      allWarnings.push(...parsed.warnings);
      galleries.push(parsed.value.entry);
      parsedSlugs.add(parsed.value.entry.slug);

      // Gallery-level index.md content (if present)
      const content = parseGalleryContent(html);
      if (content && content.markdownBody.length > 0) {
        await writeGalleryIndexContent(
          args.targetDir,
          parsed.value.entry.slug,
          content.markdownBody,
        );
      }
    } catch (e) {
      allWarnings.push({
        category: 'gallery',
        subject: url,
        message: `failed to fetch/parse: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  }

  // Discover unlisted galleries: the sitemap has no index URL for
  // listed:false galleries; their photos come from the links in posts and
  // pages. Synthesize entries so the build pipeline loads their photos into
  // the slug index.
  const allGallerySlugs = gallerySlugsFromPhotoUrls(photoUrls, baseUrl);
  for (const slug of allGallerySlugs) {
    if (parsedSlugs.has(slug)) continue;
    galleries.push({ slug, title: slug, listed: false });
    allWarnings.push(unlistedGalleryWarning(slug));
  }

  // Photo pass 1: parse, download images, buffer metadata for the hoist pass.
  interface PhotoBuffer {
    readonly gallerySlug: string;
    readonly photoSlug: string;
    readonly metadata: Partial<PhotoMetadata>;
  }
  const photoBuffer: PhotoBuffer[] = [];
  for (const url of photoUrls) {
    try {
      const html = await fetchText(url);
      const parsed = parsePhotoPage(html, url);
      allWarnings.push(...parsed.warnings);
      const { gallerySlug, photoSlug, metadata, imageUrl, imageExt } =
        parsed.value;
      photoBuffer.push({ gallerySlug, photoSlug, metadata });
      if (imageUrl && imageExt) {
        const dest = resolve(
          args.targetDir,
          'site',
          'content',
          'photos',
          gallerySlug,
          `${photoSlug}${imageExt}`,
        );
        try {
          await downloadImage(imageUrl, dest);
        } catch (e) {
          allWarnings.push({
            category: 'image',
            subject: `${gallerySlug}/${photoSlug}`,
            message: `download failed: ${e instanceof Error ? e.message : String(e)}`,
          });
        }
      }
    } catch (e) {
      allWarnings.push({
        category: 'photo',
        subject: url,
        message: `failed to fetch/parse: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  }

  // Hoist uniform license / photographer to site-level config, strip from sidecars.
  const hoist = hoistCommonFields(photoBuffer.map((p) => p.metadata));
  if (hoist.siteLicense !== undefined && siteConfig.license === undefined) {
    (siteConfig as { license?: string }).license = hoist.siteLicense;
  }
  if (
    hoist.defaultPhotographer !== undefined &&
    siteConfig.default_photographer === undefined
  ) {
    (siteConfig as { default_photographer?: string }).default_photographer =
      hoist.defaultPhotographer;
  }

  // Photo pass 2: write sidecars with stripped metadata.
  let photoCount = 0;
  for (const [i, p] of photoBuffer.entries()) {
    const stripped = hoist.strippedMetadata[i] ?? p.metadata;
    await writeSidecar(args.targetDir, p.gallerySlug, p.photoSlug, stripped);
    photoCount++;
  }

  let postCount = 0;
  for (const [url, html] of postHtml) {
    try {
      const parsed = parseBlogPost(html, url);
      allWarnings.push(...parsed.warnings);
      await writePost(args.targetDir, parsed.value);
      postCount++;
    } catch (e) {
      allWarnings.push({
        category: 'post',
        subject: url,
        message: `failed to parse: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  }

  let pageCount = 0;
  for (const [url, html] of pageHtml) {
    try {
      const parsed = parsePage(html, url);
      allWarnings.push(...parsed.warnings);
      await writePage(args.targetDir, parsed.value);
      pageCount++;
    } catch (e) {
      allWarnings.push({
        category: 'page',
        subject: url,
        message: `failed to parse: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  }

  await writeSiteConfig(args.targetDir, siteConfig);
  await writeGalleriesConfig(args.targetDir, galleries);

  const report = formatReport({
    sourceUrl: args.url,
    identifiedTheme: identity.theme,
    identifiedVersion: identity.version,
    buildTimestamp: identity.buildTimestamp,
    counts: {
      galleries: galleries.length,
      photos: photoCount,
      posts: postCount,
      pages: pageCount,
    },
    warnings: allWarnings,
  });
  await mkdir(args.targetDir, { recursive: true });
  await writeFile(
    resolve(args.targetDir, 'recovery-report.md'),
    report,
    'utf-8',
  );

  console.log(
    `\n✓ Recovered ${String(galleries.length)} galleries, ${String(photoCount)} photos, ${String(postCount)} posts, ${String(pageCount)} pages`,
  );
  console.log(`  Report: ${resolve(args.targetDir, 'recovery-report.md')}`);
  if (allWarnings.length > 0) {
    console.log(
      `  ${String(allWarnings.length)} warnings — see report for details.`,
    );
  }
}

void main().catch((err: unknown) => {
  if (err instanceof Error) {
    console.error(`\n✗ Recovery failed: ${err.message}`);
  } else {
    console.error('\n✗ Recovery failed with an unknown error');
  }
  process.exitCode = 1;
});
