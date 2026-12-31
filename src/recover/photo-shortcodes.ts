import * as cheerio from 'cheerio';
import type { Element } from 'domhandler';
import { heroImages } from '../hero-image.js';
import type { SiteConfig } from '../types.js';

const PLACEHOLDER_PREFIX = '~~~PHOTOCARD~~~';
const PLACEHOLDER_SUFFIX = '~~~END~~~';
const PLACEHOLDER_RE = new RegExp(
  `${PLACEHOLDER_PREFIX}([^~]+)${PLACEHOLDER_SUFFIX}`,
  'gu',
);

/**
 * Walks the body, replaces each `<div class="photo-card">` with a placeholder
 * text node carrying the gallery/slug derived from the inner `<a href>`.
 * Use postProcessShortcodes() on the Markdown output to swap placeholders for
 * `{{< photo "gallery/slug" >}}` shortcodes.
 *
 * Done in two steps so that Turndown's HTML→Markdown conversion can't mangle
 * the literal `<` and `>` characters in Obscura's shortcode syntax.
 */
export function rewritePhotoCards(
  $body: cheerio.Cheerio<Element>,
  $: cheerio.CheerioAPI,
): void {
  $body.find('div.photo-card').each((_, el) => {
    const card = $(el);
    const href = card.find('a').first().attr('href') ?? '';
    const m = /^.*\/photography\/([^/]+)\/([^/]+)\/$/u.exec(href);
    if (!m || m[1] === undefined || m[2] === undefined) return;
    const placeholder = `${PLACEHOLDER_PREFIX}${m[1]}/${m[2]}${PLACEHOLDER_SUFFIX}`;
    card.replaceWith($('<p></p>').text(placeholder));
  });
}

/** Replace placeholders left by rewritePhotoCards with Obscura's shortcode syntax. */
export function postProcessShortcodes(markdown: string): string {
  return markdown.replace(PLACEHOLDER_RE, (_match, slug: string) => {
    return `{{< photo "${slug}" >}}`;
  });
}

/**
 * The photo pages a post, page or gallery text links to through its photo cards, as
 * absolute URLs, each once. Hidden photos (listed: false) aren't in the
 * sitemap; this is how recovery finds the ones that are linked.
 */
export function linkedPhotoUrls(html: string, pageUrl: string): string[] {
  const $ = cheerio.load(html);
  const urls = new Set<string>();
  $('div.photo-card').each((_, el) => {
    const href = $(el).find('a').first().attr('href');
    if (href === undefined) return;
    const url = new URL(href, pageUrl);
    if (/\/photography\/[^/]+\/[^/]+\/$/u.test(url.pathname)) {
      urls.add(url.href);
    }
  });
  return [...urls];
}

export interface PhotoUrlSources {
  /** The site's base URL, without a trailing slash. */
  readonly baseUrl: string;
  /** The photo URLs in the sitemap (photos of listed galleries). */
  readonly sitemapPhotos: readonly string[];
  /**
   * Pages whose photo cards link photos: [url, html], homepage and galleries
   * included.
   */
  readonly pages: Iterable<readonly [string, string]>;
  /** `hero_image` from site.yaml, `gallery/slug` each; may be unlisted. */
  readonly heroImage?: SiteConfig['hero_image'];
}

/**
 * Every photo page to recover, each once: the sitemap's, those linked from
 * posts, pages, gallery texts and the homepage, and the configured hero images.
 * Hidden photos aren't in the sitemap (obscura-cgf1); one that nothing links
 * to can't be found.
 */
export function photoUrlsToRecover(sources: PhotoUrlSources): string[] {
  const urls = new Set(sources.sitemapPhotos);
  for (const [url, html] of sources.pages) {
    for (const photo of linkedPhotoUrls(html, url)) urls.add(photo);
  }
  for (const slug of heroImages(sources.heroImage)) {
    urls.add(new URL(`photography/${slug}/`, `${sources.baseUrl}/`).href);
  }
  return [...urls];
}
