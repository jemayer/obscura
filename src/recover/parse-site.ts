import * as cheerio from 'cheerio';
import { isSocialPlatform } from '../config.js';
import { DEFAULT_LANGUAGE, checkLanguage } from '../language.js';
import { detectLayout } from './parse-gallery.js';
import type { NavItem, SiteConfig, SocialPlatform } from '../types.js';
import type {
  ParseResult,
  RecoveredSiteConfig,
  RecoveryWarning,
} from './types.js';

/** Path → keyword mapping for Obscura's built-in nav routes (mirrors src/navigation.ts). */
const BUILTIN_PATH_TO_KEYWORD: ReadonlyMap<string, string> = new Map([
  ['/photography/', 'photography'],
  ['/tags/', 'tags'],
  ['/locations/', 'locations'],
  ['/blog/', 'blog'],
]);

/** Default 6-item menu Obscura ships with when navigation is omitted. */
const DEFAULT_NAV: readonly NavItem[] = [
  { label: 'Photography', url: 'photography' },
  { label: 'Tags', url: 'tags' },
  { label: 'Locations', url: 'locations' },
  { label: 'Blog', url: 'blog' },
  { label: 'About', url: '/about/' },
  { label: 'Contact', url: '/contact/' },
];

function navMatchesDefault(items: readonly NavItem[]): boolean {
  if (items.length !== DEFAULT_NAV.length) return false;
  return items.every((item, i) => {
    const ref = DEFAULT_NAV[i];
    return (
      ref !== undefined && item.label === ref.label && item.url === ref.url
    );
  });
}

function parseNavigation(
  $: cheerio.CheerioAPI,
  basePath: string,
): readonly NavItem[] | undefined {
  const links = $('nav.site-nav > a[href]');
  if (links.length === 0) return undefined;
  const items: NavItem[] = [];
  links.each((_, el) => {
    const href = $(el).attr('href') ?? '';
    const label = $(el).text().trim();
    if (label.length === 0) return;
    const url = navUrlFromHref(href, basePath);
    if (url === null) return;
    items.push({ label, url });
  });
  if (items.length === 0) return undefined;
  if (navMatchesDefault(items)) return undefined;
  return items;
}

function navUrlFromHref(href: string, basePath: string): string | null {
  if (/^(?:https?:\/\/|mailto:|tel:)/iu.test(href)) return href;
  if (!href.startsWith('/')) return null;
  const path =
    basePath && href.startsWith(basePath) ? href.slice(basePath.length) : href;
  const keyword = BUILTIN_PATH_TO_KEYWORD.get(path);
  if (keyword) return keyword;
  return path;
}

const SOCIAL_HOST_PATTERNS: ReadonlyArray<{
  readonly host: RegExp;
  readonly platform: SocialPlatform;
}> = [
  { host: /(^|\.)bsky\.app$/u, platform: 'bluesky' },
  { host: /(^|\.)flickr\.com$/u, platform: 'flickr' },
  { host: /(^|\.)github\.com$/u, platform: 'github' },
  { host: /(^|\.)instagram\.com$/u, platform: 'instagram' },
  { host: /(^|\.)500px\.com$/u, platform: '500px' },
  { host: /(^|\.)pixelfed\.social$/u, platform: 'pixelfed' },
  { host: /(^|\.)mastodon\.social$/u, platform: 'mastodon' },
  { host: /(^|\.)glass\.photo$/u, platform: 'glass' },
  { host: /(^|\.)obscura\.md$/u, platform: 'obscura' },
];

function detectSocialPlatform(url: string): SocialPlatform | null {
  try {
    const u = new URL(url);
    for (const { host, platform } of SOCIAL_HOST_PATTERNS) {
      if (host.test(u.hostname)) return platform;
    }
  } catch {
    /* ignore */
  }
  return null;
}

/** The photo an `<img>` of the homepage shows, as `gallery/slug`. */
function detectHeroPhoto(
  $: cheerio.CheerioAPI,
  selector: string,
): string | undefined {
  const heroImg = $(selector).first();
  if (heroImg.length === 0) return undefined;
  const candidatePaths: string[] = [];
  const src = heroImg.attr('src');
  if (src) candidatePaths.push(src);
  const srcset = heroImg.attr('srcset');
  if (srcset) {
    for (const part of srcset.split(',')) {
      const m = /^(\S+)\s+\d+w$/u.exec(part.trim());
      if (m && m[1] !== undefined) candidatePaths.push(m[1]);
    }
  }
  for (const candidate of candidatePaths) {
    const path = ((): string => {
      try {
        return new URL(candidate, 'http://placeholder').pathname;
      } catch {
        return candidate;
      }
    })();
    const m =
      /\/assets\/images\/([^/]+)\/([^/]+?)(?:-\d+w|-thumb)?\.[a-zA-Z0-9]+$/u.exec(
        path,
      );
    if (m && m[1] !== undefined && m[2] !== undefined) {
      return `${m[1]}/${m[2]}`;
    }
  }
  return undefined;
}

/** `hero_image`; a list when the theme shows a second photo beside the first. */
function detectHeroImage($: cheerio.CheerioAPI): SiteConfig['hero_image'] {
  const main = detectHeroPhoto($, 'img.hero__image');
  const second = detectHeroPhoto($, 'img.hero__second-image');
  return main !== undefined && second !== undefined ? [main, second] : main;
}

export function parseHomepage(
  html: string,
  theme: string,
): ParseResult<RecoveredSiteConfig> {
  const $ = cheerio.load(html);
  const warnings: RecoveryWarning[] = [];

  // Subtitle: editorial wraps it as <span class="site-title__subtitle"> inside
  // the .site-title link. Fall back to .hero__subtitle if header doesn't have it.
  const subtitleText =
    $('.site-title__subtitle').first().text().trim() ||
    $('.hero__subtitle').first().text().trim();
  const subtitle = subtitleText.length > 0 ? subtitleText : undefined;

  // Title: clone the .site-title link, strip the separator and subtitle child
  // elements (so we don't concatenate them into the title), then read text.
  const titleLink = $('header .site-title a').first();
  let headerTitle = '';
  if (titleLink.length > 0) {
    const clone = titleLink.clone();
    clone.find('.site-title__separator, .site-title__subtitle').remove();
    headerTitle = clone.text().trim();
  }
  if (headerTitle.length === 0) {
    headerTitle = $('header .site-title').first().text().trim();
    if (subtitle && headerTitle.endsWith(subtitle)) {
      headerTitle = headerTitle
        .slice(0, -subtitle.length)
        .replace(/\s*-?\s*$/u, '')
        .trim();
    }
  }
  const titleTag = $('title').first().text().trim();
  const title =
    headerTitle.length > 0
      ? headerTitle
      : (titleTag.split(' - ')[0] ?? '').trim();
  const description =
    $('meta[name="description"]').attr('content')?.trim() || undefined;

  const ogUrl = $('meta[property="og:url"]').attr('content')?.trim() ?? '';
  if (ogUrl.length === 0) {
    throw new Error(
      'homepage is missing <meta property="og:url">; cannot derive base_url',
    );
  }
  const baseUrl = ((): string => {
    try {
      const u = new URL(ogUrl);
      return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/u, '')}`;
    } catch {
      throw new Error(`homepage og:url is not a valid URL: ${ogUrl}`);
    }
  })();

  // The generator tag names the default photographer (ADR-015, addendum).
  // Sites built before that have at most Newspaper's visible credit.
  const taggedPhotographer = $('meta[name="generator"]')
    .first()
    .attr('data-default-photographer')
    ?.trim();
  const credit = $('footer .site-credit').first().text().trim();
  const photographerMatch =
    /^(?:Photography|Photos?|Images?)\s+by\s+(.+)$/iu.exec(credit);
  const defaultPhotographer =
    taggedPhotographer || photographerMatch?.[1]?.trim() || undefined;

  const socialLinks: {
    readonly platform: SocialPlatform;
    readonly url: string;
  }[] = [];
  $('footer .social-links a[href]').each((_, el) => {
    const href = $(el).attr('href') ?? '';
    // Themes name the platform in the label; the domain is the fallback for
    // older builds. Bluesky, Mastodon and Pixelfed run on many servers.
    const label = ($(el).attr('aria-label') ?? '').trim().toLowerCase();
    const platform = isSocialPlatform(label)
      ? label
      : detectSocialPlatform(href);
    if (platform) {
      socialLinks.push({ platform, url: href });
    } else {
      warnings.push({
        category: 'site',
        subject: href,
        message:
          'social link skipped: its platform is unknown; add it to social_links in site.yaml by hand',
      });
    }
  });

  // Language: <html lang>, unless it is the default. A tag the build would
  // refuse (malformed or unknown) is skipped with a warning.
  const lang = $('html').first().attr('lang')?.trim() ?? '';
  let language: string | undefined;
  if (lang.length > 0) {
    const check = checkLanguage(lang);
    if (!check.ok) {
      warnings.push({
        category: 'site',
        subject: 'homepage',
        message: `ignored <html lang="${lang}">: ${check.reason === 'unknown' ? 'not a known language' : 'not a valid language tag'}`,
      });
    } else if (check.tag !== DEFAULT_LANGUAGE) {
      language = check.tag;
    }
  }

  const heroImage = detectHeroImage($);
  const defaultLayout = detectLayout($);
  const baseUrlPath = ((): string => {
    try {
      return new URL(baseUrl).pathname.replace(/\/+$/u, '');
    } catch {
      return '';
    }
  })();
  const navigation = parseNavigation($, baseUrlPath);

  return {
    value: {
      theme,
      title: title.length > 0 ? title : 'Untitled',
      base_url: baseUrl,
      ...(subtitle !== undefined && { subtitle }),
      ...(description !== undefined && { description }),
      ...(language !== undefined && { language }),
      ...(defaultPhotographer !== undefined && {
        default_photographer: defaultPhotographer,
      }),
      ...(defaultLayout !== undefined && {
        gallery_default_layout: defaultLayout,
      }),
      ...(heroImage !== undefined && { hero_image: heroImage }),
      ...(navigation !== undefined && { navigation }),
      social_links: socialLinks,
    },
    warnings,
  };
}
