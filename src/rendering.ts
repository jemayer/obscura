import nunjucks from 'nunjucks';
import { resolve, dirname, basename, extname } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import type {
  SiteConfig,
  Gallery,
  Photo,
  BlogPost,
  Page,
  TagPage,
  LocationPage,
  BuildContext,
} from './types.js';
import { LICENSE_LABELS, LICENSE_URLS } from './types.js';
import {
  prefixedSrcset,
  sizes,
  bestVariant,
  responsiveImg,
  sizeAttributes,
} from './responsive.js';
import {
  bareSlug,
  encodeUrlPath,
  legacySlugify,
  normalizeReference,
  slugifyLocation,
  slugifyTag,
} from './slugs.js';
import { resolveNavigation } from './navigation.js';
import {
  formatDate,
  formatIsoDay,
  formatReadable,
  formatRfc822,
} from './dates.js';
import { truncateWords } from './excerpt.js';
import { photoAlt } from './photo-alt.js';
import { byDateDesc } from './photo-groups.js';
import { getBackLinks } from './crossref.js';
import { heroImages } from './hero-image.js';
import { everyPhoto } from './hidden-photos.js';
import { obscuraVersion } from './obscura-version.js';

// ---------------------------------------------------------------------------
// Nunjucks Environment
// ---------------------------------------------------------------------------

export interface RenderingEngine {
  readonly env: nunjucks.Environment;
  readonly siteConfig: SiteConfig;
}

/**
 * Create and configure the Nunjucks rendering environment.
 * Only the active theme's templates/ folder is searched: every theme brings
 * all the templates the build renders.
 */
export function createRenderingEngine(
  themeTemplatesDir: string,
  siteConfig: SiteConfig,
): RenderingEngine {
  const env = new nunjucks.Environment(
    new nunjucks.FileSystemLoader(themeTemplatesDir, {
      noCache: true,
    }),
    {
      autoescape: true,
      throwOnUndefined: false,
      trimBlocks: true,
      lstripBlocks: true,
    },
  );

  // -- Global variables --
  env.addGlobal('site', siteConfig);
  env.addGlobal('current_year', new Date().getFullYear());

  // Build timestamp: "YYYYMMDD-HH:mm:ss"
  const now = new Date();
  const ts =
    String(now.getFullYear()) +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0') +
    '-' +
    String(now.getHours()).padStart(2, '0') +
    ':' +
    String(now.getMinutes()).padStart(2, '0') +
    ':' +
    String(now.getSeconds()).padStart(2, '0');
  env.addGlobal('build_timestamp', ts);

  // Build month: "MM/YYYY", local time like build_timestamp.
  env.addGlobal(
    'build_month',
    String(now.getMonth() + 1).padStart(2, '0') +
      '/' +
      String(now.getFullYear()),
  );

  // Obscura version. The plain one is for the generator tag, where the
  // recovery tool uses it to negotiate parsing compatibility (see ADR-015);
  // the full one, with the patch level, is for the footer.
  const obscura = obscuraVersion(resolve(import.meta.dirname, '..'));
  env.addGlobal('obscura_version', obscura.version);
  env.addGlobal('obscura_version_full', obscura.full);

  // -- Filters --

  // Content dates are timezone-free wall-clock values (ADR-017): every date
  // filter reads them through src/dates.ts, never with local getters.

  // Date formatting: {{ date | dateformat("YYYY-MM-DD") }}
  env.addFilter('dateformat', (date: unknown, fmt?: string) => {
    if (!(date instanceof Date)) return '';
    return formatDate(date, fmt ?? 'YYYY-MM-DD');
  });

  // Human-readable date: {{ date | datereadable }}  → "15 November 2024"
  env.addFilter('datereadable', (date: unknown) => {
    if (!(date instanceof Date)) return '';
    return formatReadable(date);
  });

  // ISO calendar date for <time datetime="">: {{ date | isodate }} → "2024-11-15"
  env.addFilter('isodate', (date: unknown) => {
    if (!(date instanceof Date)) return '';
    return formatIsoDay(date);
  });

  // RFC 822 date for RSS <pubDate>: {{ date | rfc822 }}
  env.addFilter('rfc822', (date: unknown) => {
    if (!(date instanceof Date)) return '';
    return formatRfc822(date);
  });

  // Srcset from photo variants: {{ photo.variants | srcset }}
  env.addFilter('srcset', (variants: unknown) => {
    if (!Array.isArray(variants)) return '';
    return prefixedSrcset(variants as Photo['variants'], siteConfig.base_path);
  });

  // Sizes attribute: {{ photo | sizes }}
  env.addFilter('sizes', () => {
    return sizes();
  });

  // Best variant for a target width: {{ photo.variants | bestvariant(800) }}
  env.addFilter('bestvariant', (variants: unknown, width: number) => {
    if (!Array.isArray(variants)) return null;
    return bestVariant(variants as Photo['variants'], width) ?? null;
  });

  // Responsive <img> tag: {{ photo | responsiveimg("css-class") }}
  env.addFilter('responsiveimg', (photo: unknown, cssClass?: string) => {
    if (!photo || typeof photo !== 'object') return '';
    return new nunjucks.runtime.SafeString(
      responsiveImg(photo as Photo, siteConfig.base_path, cssClass),
    );
  });

  // Image description: <img alt="{{ photo | photoalt }}">
  env.addFilter('photoalt', (photo: unknown) => {
    if (!photo || typeof photo !== 'object') return '';
    return photoAlt(photo as Photo);
  });

  // Split text into user-perceived characters, keeping emoji and combining
  // marks whole (Nunjucks' `list` splits UTF-16 code units):
  // {% for ch in word | graphemes %}
  const graphemeSegmenter = new Intl.Segmenter(undefined, {
    granularity: 'grapheme',
  });
  env.addFilter('graphemes', (str: unknown) => {
    if (typeof str !== 'string') return [];
    return Array.from(graphemeSegmenter.segment(str), (s) => s.segment);
  });

  // Extract bare photo slug from namespaced slug: {{ photo.slug | bareslug }}
  env.addFilter('bareslug', (slug: unknown) => {
    if (typeof slug !== 'string') return '';
    return bareSlug(slug);
  });

  // Slugify a tag for URL: {{ tag | slugifytag }}
  env.addFilter('slugifytag', (tag: unknown) => {
    if (typeof tag !== 'string') return '';
    return slugifyTag(tag);
  });

  // Slugify a location for URL: {{ location | slugifylocation }}
  env.addFilter('slugifylocation', (location: unknown) => {
    if (typeof location !== 'string') return '';
    return slugifyLocation(location);
  });

  // URL builder: {{ "/photography/" | url }} → base-path-relative path
  env.addFilter('url', (path: unknown) => {
    if (typeof path !== 'string') return '';
    const clean = path.startsWith('/') ? path : `/${path}`;
    return encodeUrlPath(`${siteConfig.base_path}${clean}`);
  });

  // Absolute URL (same as url, but explicit name for RSS/sitemap)
  env.addFilter('absurl', (path: unknown) => {
    if (typeof path !== 'string') return '';
    const base = siteConfig.base_url.replace(/\/+$/, '');
    const clean = path.startsWith('/') ? path : `/${path}`;
    return encodeUrlPath(`${base}${clean}`);
  });

  // Truncate text to N characters with ellipsis
  env.addFilter('truncatewords', (str: unknown, count: number) => {
    if (typeof str !== 'string') return '';
    return truncateWords(str, count);
  });

  // Mark string as safe (no auto-escaping)
  env.addFilter('safe_html', (str: unknown) => {
    if (typeof str !== 'string') return '';
    return new nunjucks.runtime.SafeString(str);
  });

  // JSON for a <script> element (JSON-LD): {{ caption | jsonscript }}.
  // JSON.stringify alone lets "</script>" close the element; escaping <, >
  // and & (and the line separators JSON allows but JavaScript doesn't) as
  // \uXXXX keeps the same JSON value and the text inside the script.
  env.addFilter('jsonscript', (value: unknown) => {
    // JSON.stringify returns undefined for a function, despite its type
    const encoded: unknown = JSON.stringify(value ?? null);
    const json = typeof encoded === 'string' ? encoded : 'null';
    return new nunjucks.runtime.SafeString(
      json
        .replace(/</gu, '\\u003c')
        .replace(/>/gu, '\\u003e')
        .replace(/&/gu, '\\u0026')
        .replace(/\u2028/gu, '\\u2028')
        .replace(/\u2029/gu, '\\u2029'),
    );
  });

  // License label: {{ "CC-BY-4.0" | licenselabel }} → "CC BY 4.0"
  env.addFilter('licenselabel', (license: unknown) => {
    if (typeof license !== 'string') return '';
    return LICENSE_LABELS[license] ?? license;
  });

  // License URL: {{ "CC-BY-4.0" | licenseurl }} → "https://creativecommons.org/licenses/by/4.0/"
  env.addFilter('licenseurl', (license: unknown) => {
    if (typeof license !== 'string') return '';
    return LICENSE_URLS[license] ?? '';
  });

  return { env, siteConfig };
}

// ---------------------------------------------------------------------------
// Page rendering helpers
// ---------------------------------------------------------------------------

/**
 * Render a template to a string.
 */
export function render(
  engine: RenderingEngine,
  template: string,
  context: Record<string, unknown>,
): string {
  return engine.env.render(template, context);
}

/**
 * Render a template and write the result to a file in distDir.
 * Creates parent directories as needed.
 */
export async function renderToFile(
  engine: RenderingEngine,
  template: string,
  context: Record<string, unknown>,
  distDir: string,
  outputPath: string,
): Promise<void> {
  const html = render(engine, template, context);
  const fullPath = resolve(distDir, outputPath);
  await mkdir(dirname(fullPath), { recursive: true });
  await writeFile(fullPath, html, 'utf-8');
}

// ---------------------------------------------------------------------------
// Page renderers — each corresponds to a route
// ---------------------------------------------------------------------------

/** A photo with the gallery it stands in, as templates get it. */
interface PhotoEntry {
  readonly photo: Photo;
  readonly gallery: Gallery;
}

export interface HeroPhotos {
  readonly main?: PhotoEntry | undefined;
  /** For themes that show a second photo beside the main one. */
  readonly second?: PhotoEntry | undefined;
}

/** Width divided by height; undefined for a photo without image files. */
function aspectRatio(photo: Photo): number | undefined {
  const [first, ...rest] = photo.variants;
  if (first === undefined) return undefined;
  const largest = rest.reduce((a, b) => (a.width > b.width ? a : b), first);
  return largest.width / largest.height;
}

/**
 * Select the photos that open the homepage.
 *
 * The ones `hero_image` names (as "gallery-slug/photo-slug") are looked up; a
 * single one stays alone. Whatever is not named or not found is picked from
 * the recent photos: the first landscape photo as the main one, the first
 * upright one as the second.
 */
export function selectHeroPhotos(
  recentPhotos: readonly PhotoEntry[],
  galleries: readonly Gallery[],
  configured: SiteConfig['hero_image'],
): HeroPhotos {
  const [mainReference, secondReference] = heroImages(configured);
  const photoIndex = buildPhotoIndex(galleries);
  // Same rules as SlugIndex.resolve: the file name works too (obscura-zvsy)
  const named = (reference: string | undefined): PhotoEntry | undefined =>
    reference === undefined
      ? undefined
      : photoIndex.get(normalizeReference(reference));

  const main =
    named(mainReference) ??
    recentPhotos.find((item) => (aspectRatio(item.photo) ?? 0) > 1);
  if (main === undefined) return {};
  if (mainReference !== undefined && secondReference === undefined) {
    return { main };
  }

  const second =
    named(secondReference) ??
    recentPhotos.find(
      (item) =>
        item.photo.slug !== main.photo.slug &&
        (aspectRatio(item.photo) ?? 1) < 1,
    );
  return second === undefined || second.photo.slug === main.photo.slug
    ? { main }
    : { main, second };
}

/** Render the homepage (/) */
export async function renderHomepage(
  engine: RenderingEngine,
  galleries: readonly Gallery[],
  posts: readonly BlogPost[],
  homepageContent: string | undefined,
  distDir: string,
): Promise<void> {
  // Collect all photos from listed galleries, sort by date descending
  const allPhotos = galleries
    .filter((g) => g.listed)
    .flatMap((g) => g.photos.map((p) => ({ photo: p, gallery: g })))
    .sort(byDateDesc)
    .slice(0, engine.siteConfig.recent_shots_count);

  const heroPhotos = selectHeroPhotos(
    allPhotos,
    galleries,
    engine.siteConfig.hero_image,
  );

  const processedContent = withPhotoCards(engine, homepageContent, galleries);

  // Pass a handful of recent posts for the homepage
  const recentPosts = posts.slice(0, 5);

  await renderToFile(
    engine,
    'homepage.html',
    {
      recent_photos: allPhotos,
      galleries: galleries.filter((g) => g.listed),
      homepage_content: processedContent,
      hero: heroPhotos.main,
      hero_second: heroPhotos.second,
      recent_posts: recentPosts,
    },
    distDir,
    'index.html',
  );
}

/** Render the gallery index (/photography/) */
export async function renderGalleryIndex(
  engine: RenderingEngine,
  galleries: readonly Gallery[],
  galleryIndexContent: string | undefined,
  distDir: string,
): Promise<void> {
  const listed = galleries.filter((g) => g.listed);
  const content = withPhotoCards(engine, galleryIndexContent, galleries);
  await renderToFile(
    engine,
    'gallery-index.html',
    { galleries: listed, gallery_index_content: content },
    distDir,
    'photography/index.html',
  );
}

/**
 * Render a single gallery page (/photography/<slug>/). Themes also get
 * `galleries`: the listed galleries in their order, as on the gallery index,
 * e.g. to link the previous and next gallery.
 */
export async function renderGalleryPage(
  engine: RenderingEngine,
  gallery: Gallery,
  galleries: readonly Gallery[],
  distDir: string,
): Promise<void> {
  const renderedContent = withPhotoCards(
    engine,
    gallery.renderedContent,
    galleries,
  );
  const galleryWithCards =
    renderedContent === undefined ? gallery : { ...gallery, renderedContent };
  await renderToFile(
    engine,
    'gallery.html',
    { gallery: galleryWithCards, galleries: galleries.filter((g) => g.listed) },
    distDir,
    `photography/${gallery.slug}/index.html`,
  );
}

/** Render a photo permalink (/photography/<gallery>/<photo>/) */
export async function renderPhotoPage(
  engine: RenderingEngine,
  photo: Photo,
  gallery: Gallery,
  backLinks: readonly BlogPost[],
  distDir: string,
): Promise<void> {
  await renderToFile(
    engine,
    'photo.html',
    { photo, gallery, back_links: backLinks },
    distDir,
    `photography/${gallery.slug}/${bareSlug(photo.slug)}/index.html`,
  );
}

/**
 * Render the blog index (/blog/). Themes also get `post_photos`: each post's
 * first embedded photo (the one used as its og:image), or null, by slug.
 */
export async function renderBlogIndex(
  engine: RenderingEngine,
  posts: readonly BlogPost[],
  galleries: readonly Gallery[],
  distDir: string,
): Promise<void> {
  const photoIndex = buildPhotoIndex(galleries);
  const postPhotos: Record<string, Photo | null> = {};
  for (const post of posts) {
    const firstRef = post.referencedPhotos[0];
    postPhotos[post.slug] =
      (firstRef ? photoIndex.get(firstRef)?.photo : undefined) ?? null;
  }
  await renderToFile(
    engine,
    'blog-index.html',
    { posts, post_photos: postPhotos },
    distDir,
    'blog/index.html',
  );
}

/** Render a single blog post (/blog/<slug>/) */
export async function renderBlogPost(
  engine: RenderingEngine,
  post: BlogPost,
  galleries: readonly Gallery[],
  distDir: string,
): Promise<void> {
  // Replace shortcodes in rendered content with photo cards
  const photoIndex = buildPhotoIndex(galleries);
  const content = replaceShortcodes(
    post.renderedContent,
    photoIndex,
    engine.siteConfig.base_path,
  );
  const postWithCards = { ...post, renderedContent: content };

  // Use the first referenced photo as the OG image for social previews
  const firstRef = post.referencedPhotos[0];
  const ogEntry = firstRef ? photoIndex.get(firstRef) : undefined;
  const ogImage = ogEntry?.photo ?? null;

  await renderToFile(
    engine,
    'blog-post.html',
    { post: postWithCards, og_image: ogImage },
    distDir,
    `blog/${post.slug}/index.html`,
  );
}

/** Render a simple page (/<slug>/) */
export async function renderPage(
  engine: RenderingEngine,
  page: Page,
  galleries: readonly Gallery[],
  distDir: string,
): Promise<void> {
  const photoIndex = buildPhotoIndex(galleries);
  const content = replaceShortcodes(
    page.renderedContent,
    photoIndex,
    engine.siteConfig.base_path,
  );
  const pageWithCards = { ...page, renderedContent: content };
  await renderToFile(
    engine,
    'page.html',
    { page: pageWithCards },
    distDir,
    `${page.slug}/index.html`,
  );
}

/** Render the tag index (/tags/) */
export async function renderTagIndex(
  engine: RenderingEngine,
  tagPages: readonly TagPage[],
  distDir: string,
): Promise<void> {
  await renderToFile(
    engine,
    'tag-index.html',
    { tag_pages: tagPages },
    distDir,
    'tags/index.html',
  );
}

/** Render a single tag page (/tags/<slug>/) */
export async function renderTagPage(
  engine: RenderingEngine,
  tagPage: TagPage,
  distDir: string,
): Promise<void> {
  await renderToFile(
    engine,
    'tag.html',
    { tag_page: tagPage },
    distDir,
    `tags/${tagPage.slug}/index.html`,
  );
}

/** Render the location index (/locations/) */
export async function renderLocationIndex(
  engine: RenderingEngine,
  locationPages: readonly LocationPage[],
  distDir: string,
): Promise<void> {
  await renderToFile(
    engine,
    'location-index.html',
    { location_pages: locationPages },
    distDir,
    'locations/index.html',
  );
}

/** Render a single location page (/locations/<slug>/) */
export async function renderLocationPage(
  engine: RenderingEngine,
  locationPage: LocationPage,
  distDir: string,
): Promise<void> {
  await renderToFile(
    engine,
    'location.html',
    { location_page: locationPage },
    distDir,
    `locations/${locationPage.slug}/index.html`,
  );
}

/** Render the 404 page */
export async function render404(
  engine: RenderingEngine,
  distDir: string,
): Promise<void> {
  await renderToFile(engine, '404.html', {}, distDir, '404.html');
}

/** Render the RSS feed (/feed.xml) */
export async function renderRssFeed(
  engine: RenderingEngine,
  posts: readonly BlogPost[],
  distDir: string,
): Promise<void> {
  await renderToFile(engine, 'feed.xml', { posts }, distDir, 'feed.xml');
}

/** Render the sitemap (/sitemap.xml) */
export async function renderSitemap(
  engine: RenderingEngine,
  context: BuildContext,
  distDir: string,
): Promise<void> {
  const { galleries, posts, pages, tagPages, locationPages } = context;
  await renderToFile(
    engine,
    'sitemap.xml',
    {
      // Every gallery: the templates list only listed galleries' pages, and
      // gallery.photos leaves hidden photos out (obscura-cgf1)
      galleries,
      posts,
      pages,
      tag_pages: tagPages,
      location_pages: locationPages,
    },
    distDir,
    'sitemap.xml',
  );
}

// ---------------------------------------------------------------------------
// Full-site renderer
// ---------------------------------------------------------------------------

/**
 * Render all pages for the site.
 */
export async function renderAll(
  engine: RenderingEngine,
  context: BuildContext,
  distDir: string,
): Promise<void> {
  const {
    siteConfig,
    galleries,
    posts,
    pages,
    crossReferences,
    tagPages,
    locationPages,
    homepageContent,
    galleryIndexContent,
  } = context;

  // Resolve navigation and inject as global template variable
  const navItems = resolveNavigation(siteConfig, pages);
  engine.env.addGlobal('nav_items', navItems);
  // Tag pages exist for photo tags only: a theme links a post tag just when
  // its slug is here
  engine.env.addGlobal(
    'tag_page_slugs',
    tagPages.map((t) => t.slug),
  );
  // Neither does every photo tag or location have a page: those only hidden
  // photos have don't (obscura-cgf1). A theme links them just when listed
  engine.env.addGlobal(
    'location_page_slugs',
    locationPages.map((l) => l.slug),
  );

  // Homepage
  await renderHomepage(engine, galleries, posts, homepageContent, distDir);

  // Gallery index
  await renderGalleryIndex(engine, galleries, galleryIndexContent, distDir);

  // Individual galleries and photos
  for (const gallery of galleries) {
    // Unlisted galleries get their page too, in no list (obscura-cgf1)
    await renderGalleryPage(engine, gallery, galleries, distDir);

    for (const photo of everyPhoto(gallery)) {
      const postSlugs = getBackLinks(crossReferences, photo.slug);
      const backLinks = posts.filter((p) => postSlugs.includes(p.slug));
      await renderPhotoPage(engine, photo, gallery, backLinks, distDir);
    }
  }

  // Blog
  await renderBlogIndex(engine, posts, galleries, distDir);
  for (const post of posts) {
    await renderBlogPost(engine, post, galleries, distDir);
  }

  // Pages
  for (const page of pages) {
    await renderPage(engine, page, galleries, distDir);
  }

  // Tags
  if (tagPages.length > 0) {
    await renderTagIndex(engine, tagPages, distDir);
    for (const tagPage of tagPages) {
      await renderTagPage(engine, tagPage, distDir);
    }
  }

  // Locations
  if (locationPages.length > 0) {
    await renderLocationIndex(engine, locationPages, distDir);
    for (const locationPage of locationPages) {
      await renderLocationPage(engine, locationPage, distDir);
    }
  }

  // 404
  await render404(engine, distDir);

  // RSS feed
  await renderRssFeed(engine, posts, distDir);

  // Sitemap
  await renderSitemap(engine, context, distDir);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Build a lookup map from photo slug (both namespaced and bare) to photo + gallery.
 */
function buildPhotoIndex(
  galleries: readonly Gallery[],
): Map<string, { photo: Photo; gallery: Gallery }> {
  const index = new Map<string, { photo: Photo; gallery: Gallery }>();
  for (const gallery of galleries) {
    for (const photo of everyPhoto(gallery)) {
      index.set(photo.slug, { photo, gallery });
      // Also index by bare slug for shortcode matching
      const bare = bareSlug(photo.slug);
      if (!index.has(bare)) {
        index.set(bare, { photo, gallery });
      }
      // And by the slug the photo had before ADR-019 (Köln → kln), so old
      // shortcodes and hero_image keep working; SlugIndex warns about them.
      const legacy = legacySlugify(
        basename(photo.sourcePath, extname(photo.sourcePath)),
      );
      if (legacy !== '' && legacy !== bare) {
        const legacyFull = `${gallery.slug}/${legacy}`;
        if (!index.has(legacyFull)) index.set(legacyFull, { photo, gallery });
        if (!index.has(legacy)) index.set(legacy, { photo, gallery });
      }
    }
  }
  return index;
}

/** Undo the escaping Markdown applies to text: `&`, `<`, `>`, quotes. */
function unescapeHtml(text: string): string {
  return text.replace(
    /&(?:#x([0-9a-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/giu,
    (entity, hex?: string, dec?: string, name?: string) => {
      if (hex !== undefined) return String.fromCodePoint(parseInt(hex, 16));
      if (dec !== undefined) return String.fromCodePoint(Number(dec));
      const named: Record<string, string> = {
        amp: '&',
        lt: '<',
        gt: '>',
        quot: '"',
        apos: "'",
      };
      return named[(name ?? '').toLowerCase()] ?? entity;
    },
  );
}

/** An optional text (homepage, galleries) with its shortcodes as photo cards. */
function withPhotoCards(
  engine: RenderingEngine,
  html: string | undefined,
  galleries: readonly Gallery[],
): string | undefined {
  if (!html) return undefined;
  return replaceShortcodes(
    html,
    buildPhotoIndex(galleries),
    engine.siteConfig.base_path,
  );
}

/**
 * Replace {{< photo "slug" >}} shortcodes in rendered HTML with photo cards.
 * The loaders in markdown.ts have checked that every photo exists.
 */
function replaceShortcodes(
  html: string,
  photoIndex: Map<string, { photo: Photo; gallery: Gallery }>,
  basePath: string,
): string {
  // Split on <pre>/<code> blocks to avoid replacing shortcodes inside them
  const parts = html.split(
    /(<pre[\s>][\s\S]*?<\/pre>|<code[\s>][\s\S]*?<\/code>)/g,
  );
  // The name may contain characters Markdown escapes ("Black & White.jpg"
  // arrives as "Black &#x26; White.jpg"), so match up to the closing quote
  const shortcodeRe =
    /(?:<p>)?\{\{(?:&lt;|&#x3C;)\s*photo\s+(?:&quot;|&#x22;|")((?:(?!&quot;|&#x22;|").)+?)(?:&quot;|&#x22;|")\s*(?:&gt;|&#x3E;|>)\}\}(?:<\/p>)?/g;

  const result = parts.map((part, i) => {
    // Odd-indexed parts are <pre>/<code> blocks — leave them alone
    if (i % 2 === 1) return part;
    return part.replace(shortcodeRe, (_match, escaped: string) => {
      const slug = unescapeHtml(escaped);
      const entry = photoIndex.get(normalizeReference(slug));
      if (!entry) return `<!-- photo not found: ${escaped} -->`;
      return renderPhotoCard(entry.photo, entry.gallery, basePath);
    });
  });

  return result.join('');
}

/**
 * Render a photo card for use inside blog post content.
 */
function renderPhotoCard(
  photo: Photo,
  gallery: Gallery,
  basePath: string,
): string {
  const best = bestVariant(photo.variants, 800);
  if (!best) return '';

  const alt = escapeAttr(photoAlt(photo));
  const href = encodeUrlPath(
    `${basePath}/photography/${gallery.slug}/${bareSlug(photo.slug)}/`,
  );
  const title = photo.metadata.title;
  const meta: string[] = [];
  if (photo.metadata.location) meta.push(escapeAttr(photo.metadata.location));
  if (photo.metadata.camera) meta.push(escapeAttr(photo.metadata.camera));

  return [
    '<div class="photo-card">',
    `  <a href="${href}">`,
    '    <div class="photo-card__image">',
    `      <img src="${encodeUrlPath(`${basePath}${best.path}`)}" ${sizeAttributes(best)} srcset="${prefixedSrcset(photo.variants, basePath)}" sizes="(max-width: 57rem) 100vw, 57rem" alt="${alt}" loading="lazy" decoding="async">`,
    '    </div>',
    '    <div class="photo-card__info">',
    title
      ? `      <span class="photo-card__title">${escapeAttr(title)}</span>`
      : '',
    meta.length
      ? `      <span class="photo-card__meta">${meta.join(' · ')}</span>`
      : '',
    '    </div>',
    '  </a>',
    '</div>',
  ]
    .filter(Boolean)
    .join('\n');
}

function escapeAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
