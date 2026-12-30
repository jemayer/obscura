import * as cheerio from 'cheerio';
import type { GalleryEntry, GalleryLayout } from '../types.js';
import type { ParsedGallery, ParseResult, RecoveryWarning } from './types.js';
import {
  rewritePhotoCards,
  postProcessShortcodes,
} from './photo-shortcodes.js';
import { createTurndown } from './turndown.js';
import { decodeUrlSegment } from '../slugs.js';

const turndown = createTurndown();

function deriveSlug(pageUrl: string): string {
  const path = new URL(pageUrl).pathname;
  const m = /^.*\/photography\/([^/]+)\/$/u.exec(path);
  if (!m || m[1] === undefined) {
    throw new Error(`gallery URL does not match /photography/<g>/: ${pageUrl}`);
  }
  return decodeUrlSegment(m[1]);
}

/**
 * The layout a page's photo grid starts with: on a gallery page the gallery's
 * own or else the site default, on the homepage the site default. Undefined
 * for a theme without layouts (Newspaper, Boutique) and for a page without photos.
 */
export function detectLayout($: cheerio.CheerioAPI): GalleryLayout | undefined {
  const layout = $('.gallery-grid[data-default-layout]')
    .first()
    .attr('data-default-layout');
  if (layout === 'grid' || layout === 'masonry') return layout;
  // Classes no built-in theme writes; a custom theme may
  const container = $('.gallery').first();
  if (container.hasClass('gallery--grid')) return 'grid';
  if (container.hasClass('gallery--masonry')) return 'masonry';
  return undefined;
}

export function parseGalleryPage(
  html: string,
  pageUrl: string,
  listedSlugs: ReadonlySet<string>,
): ParseResult<ParsedGallery> {
  const $ = cheerio.load(html);
  const warnings: RecoveryWarning[] = [];
  const slug = deriveSlug(pageUrl);

  const title = $('h1').first().text().trim();
  if (title.length === 0) {
    warnings.push({
      category: 'gallery',
      subject: slug,
      message: 'no <h1> found on gallery page; using slug as title',
    });
  }

  // Themes show .page-subtitle only when there's no gallery index.md, whose
  // text replaces it (recovered separately by parseGalleryContent). The
  // description is then only in og:description.
  const description =
    $('.page-subtitle').first().text().trim() ||
    ($('meta[property="og:description"]').attr('content') ?? '').trim();
  const layout = detectLayout($);

  const entry: GalleryEntry = {
    slug,
    title: title.length > 0 ? title : slug,
    listed: listedSlugs.has(slug),
    ...(description.length > 0 && { description }),
    ...(layout !== undefined && { layout }),
  };

  return { value: { entry }, warnings };
}

/**
 * The entry without its layout if that is the site default anyway: a page
 * doesn't say which of the two set it. Without a known default, it stays.
 */
export function withoutDefaultLayout(
  entry: GalleryEntry,
  siteDefault: GalleryLayout | undefined,
): GalleryEntry {
  const { layout, ...rest } = entry;
  return layout === siteDefault ? rest : entry;
}

/**
 * Extract the gallery's rendered index.md content from <div class="gallery-content">
 * and return it as Markdown ready to be written to site/content/photos/<slug>/index.md.
 * Returns null when the gallery has no index.md.
 */
export function parseGalleryContent(html: string): {
  readonly markdownBody: string;
  readonly conversionFailed: boolean;
  readonly rawHtml?: string;
} | null {
  const $ = cheerio.load(html);
  const section = $('.gallery-content').first();
  if (section.length === 0) return null;
  rewritePhotoCards(section, $);
  const bodyHtml = section.html() ?? '';
  try {
    return {
      markdownBody: postProcessShortcodes(turndown.turndown(bodyHtml).trim()),
      conversionFailed: false,
    };
  } catch {
    return {
      markdownBody: '',
      conversionFailed: true,
      rawHtml: bodyHtml,
    };
  }
}

/**
 * The gallery overview's own text (site/content/photos/index.md), from
 * <div class="gallery-index-content"> on /photography/, as Markdown. Null when
 * the overview has none, or the text can't be converted.
 */
export function parseGalleryOverviewContent(html: string): string | null {
  const $ = cheerio.load(html);
  const section = $('.gallery-index-content').first();
  if (section.length === 0) return null;
  rewritePhotoCards(section, $);
  try {
    const markdown = postProcessShortcodes(
      turndown.turndown(section.html() ?? '').trim(),
    );
    return markdown.length > 0 ? markdown : null;
  } catch {
    return null;
  }
}

/**
 * Parse /photography/ to discover which gallery slugs are listed.
 * Any gallery whose detail page exists but isn't linked from here is `listed: false`.
 */
export function parseGalleryIndex(html: string, baseUrl: string): Set<string> {
  const $ = cheerio.load(html);
  const base = baseUrl.replace(/\/+$/u, '');
  const slugs = new Set<string>();
  $('a').each((_, el) => {
    const href = $(el).attr('href');
    if (!href) return;
    const abs = href.startsWith('http') ? href : `${base}${href}`;
    const path = ((): string => {
      try {
        return new URL(abs).pathname;
      } catch {
        return '';
      }
    })();
    const m = /^.*\/photography\/([^/]+)\/$/u.exec(path);
    if (m && m[1] !== undefined) slugs.add(m[1]);
  });
  return slugs;
}
