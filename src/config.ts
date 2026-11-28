import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';
import type {
  SiteConfig,
  GalleryConfig,
  GalleryEntry,
  GalleryLayout,
  ImageConfig,
  DisplayField,
  SocialLink,
  SocialPlatform,
  NavItem,
} from './types.js';
import { ALL_DISPLAY_FIELDS, EXIF_SUB_FIELDS } from './types.js';
import { DEFAULT_MAP_STYLE, DEFAULT_MAP_ZOOM } from './maps.js';

const DEFAULT_IMAGE_CONFIG: ImageConfig = {
  breakpoints: [400, 800, 1200, 2400],
  webp_quality: 85,
  max_dimension: 2400,
};

const DEFAULT_LICENSE = 'all-rights-reserved';

const DEFAULT_GALLERY_LAYOUT: GalleryLayout = 'masonry';

const VALID_SOCIAL_PLATFORMS: readonly string[] = [
  '500px',
  'bluesky',
  'flickr',
  'github',
  'instagram',
  'mastodon',
  'pixelfed',
  'glass',
];

const DEFAULT_SITE_CONFIG: SiteConfig = {
  base_url: 'http://localhost:3000',
  base_path: '',
  title: 'My Photography',
  theme: 'editorial',
  map_style: DEFAULT_MAP_STYLE,
  map_zoom: DEFAULT_MAP_ZOOM,
  recent_shots_count: 12,
  images: DEFAULT_IMAGE_CONFIG,
  license: DEFAULT_LICENSE,
  gallery_default_layout: DEFAULT_GALLERY_LAYOUT,
  social_links: [],
  photo_display_fields: ALL_DISPLAY_FIELDS,
  lightbox_display_fields: ALL_DISPLAY_FIELDS,
};

const DEFAULT_GALLERY_CONFIG: GalleryConfig = {
  galleries: [{ slug: 'post-assets', title: 'Post Assets', listed: false }],
};

interface RawSocialLink {
  platform?: string;
  url?: string;
}

interface RawSiteConfig {
  base_url?: string;
  title?: string;
  description?: string;
  subtitle?: string;
  theme?: string;
  map_style?: string;
  map_zoom?: number;
  recent_shots_count?: number;
  license?: string;
  default_photographer?: string;
  gallery_default_layout?: string;
  social_links?: RawSocialLink[];
  photo_display_fields?: string[];
  lightbox_display_fields?: string[];
  hero_image?: string;
  navigation?: Array<{ label?: string; url?: string }>;
  images?: RawImageConfig;
}

interface RawImageConfig {
  breakpoints?: number[];
  webp_quality?: number;
  max_dimension?: number;
  watermark_image?: string;
  watermark_size?: number;
  watermark_inset?: number;
  watermark_opacity?: number;
}

interface RawGalleryEntry {
  slug: string;
  title: string;
  description?: string;
  listed?: boolean;
  layout?: GalleryLayout;
}

interface RawGalleryConfig {
  galleries?: RawGalleryEntry[];
}

/**
 * Extract the pathname from a base URL, stripping trailing slashes.
 * Returns "" for root URLs, "/portfolio" for "https://example.com/portfolio/", etc.
 */
export function extractBasePath(baseUrl: string): string {
  try {
    const pathname = new URL(baseUrl).pathname;
    return pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

/**
 * Parse and validate social links from config.
 * Silently drops entries with unrecognised platforms or missing URLs.
 */
export function parseSocialLinks(
  raw: RawSocialLink[] | undefined,
): readonly SocialLink[] {
  if (!raw || !Array.isArray(raw)) return [];
  const result: SocialLink[] = [];
  for (const entry of raw) {
    if (
      typeof entry.platform === 'string' &&
      VALID_SOCIAL_PLATFORMS.includes(entry.platform) &&
      typeof entry.url === 'string' &&
      entry.url.length > 0
    ) {
      result.push({
        platform: entry.platform as SocialPlatform,
        url: entry.url,
      });
    }
  }
  return result;
}

/**
 * Parse and validate a display-fields array from config.
 * Returns only recognised field names; falls back to all fields if omitted.
 * The alias "exif" expands to date, camera, lens, settings.
 *
 * Supports two modes (must not be mixed):
 *  - Additive:     ["date", "camera"]       → show only these fields
 *  - Subtractive:  ["-photographer"]         → show all fields except these
 */
export function parseDisplayFields(
  raw: string[] | undefined,
): readonly DisplayField[] {
  if (!raw || !Array.isArray(raw)) return ALL_DISPLAY_FIELDS;
  const allFieldNames = ALL_DISPLAY_FIELDS as readonly string[];

  const negations: DisplayField[] = [];
  const additions: DisplayField[] = [];
  let hasPositive = false;
  let hasNegative = false;

  for (const f of raw) {
    if (f.startsWith('-')) {
      const name = f.slice(1);
      if (allFieldNames.includes(name)) {
        hasNegative = true;
        negations.push(name as DisplayField);
      }
    } else {
      hasPositive = true;
      if (f === 'exif') {
        for (const sub of EXIF_SUB_FIELDS) {
          if (!additions.includes(sub)) additions.push(sub);
        }
      } else if (allFieldNames.includes(f)) {
        const field = f as DisplayField;
        if (!additions.includes(field)) additions.push(field);
      }
    }
  }

  if (hasPositive && hasNegative) {
    throw new Error(
      'display_fields cannot mix inclusions and exclusions (e.g. "date" and "-photographer")',
    );
  }

  if (hasNegative) {
    return ALL_DISPLAY_FIELDS.filter((f) => !negations.includes(f));
  }

  return additions.length > 0 ? additions : ALL_DISPLAY_FIELDS;
}

/**
 * Parse and validate navigation items from config.
 * Returns undefined when omitted (use default menu), or the validated list.
 */
export function parseNavigation(
  raw: Array<{ label?: string; url?: string }> | undefined,
): readonly NavItem[] | undefined {
  if (!raw || !Array.isArray(raw)) return undefined;
  const result: NavItem[] = [];
  for (const entry of raw) {
    if (
      typeof entry.label === 'string' &&
      entry.label.length > 0 &&
      typeof entry.url === 'string' &&
      entry.url.length > 0
    ) {
      result.push({ label: entry.label, url: entry.url });
    }
  }
  return result;
}

/**
 * Parse and validate the `images:` block from config.
 *
 * `max_dimension` caps the longest side of every generated variant. It must be
 * a positive integer; anything else is a config error rather than something to
 * silently paper over.
 */
export function parseImageConfig(
  raw: RawImageConfig | undefined,
  projectRoot = '.',
): ImageConfig {
  const breakpoints = raw?.breakpoints ?? DEFAULT_IMAGE_CONFIG.breakpoints;
  const webpQuality = raw?.webp_quality ?? DEFAULT_IMAGE_CONFIG.webp_quality;
  const maxDimension = raw?.max_dimension ?? DEFAULT_IMAGE_CONFIG.max_dimension;
  const watermarkImage = raw?.watermark_image;
  const watermarkSize = raw?.watermark_size;
  const watermarkInset = raw?.watermark_inset;
  const watermarkOpacity = raw?.watermark_opacity;

  if (
    watermarkSize !== undefined &&
    (!Number.isFinite(watermarkSize) || watermarkSize <= 0 || watermarkSize > 1)
  ) {
    throw new Error(
      'images.watermark_size must be greater than 0 and at most 1',
    );
  }
  if (
    watermarkInset !== undefined &&
    (!Number.isFinite(watermarkInset) ||
      watermarkInset < 0 ||
      watermarkInset >= 0.5)
  ) {
    throw new Error(
      'images.watermark_inset must be at least 0 and less than 0.5',
    );
  }
  if (
    watermarkOpacity !== undefined &&
    (!Number.isFinite(watermarkOpacity) || watermarkOpacity < 0)
  ) {
    throw new Error(
      'images.watermark_opacity must be a finite nonnegative multiplier',
    );
  }

  if (
    watermarkImage !== undefined &&
    (typeof watermarkImage !== 'string' || watermarkImage.trim() === '')
  ) {
    throw new Error('images.watermark_image must be a nonempty file path');
  }

  if (!Number.isInteger(maxDimension) || maxDimension <= 0) {
    throw new Error(
      `images.max_dimension must be a positive integer, got: ${String(maxDimension)}`,
    );
  }

  const smallestBreakpoint =
    breakpoints.length > 0 ? Math.min(...breakpoints) : 0;
  if (maxDimension < smallestBreakpoint) {
    console.warn(
      `Warning: images.max_dimension (${String(maxDimension)}) is smaller than the ` +
        `smallest breakpoint (${String(smallestBreakpoint)}). Every breakpoint will be ` +
        `skipped and photos will get a single variant no larger than ${String(maxDimension)}px.`,
    );
  }

  return {
    breakpoints,
    webp_quality: webpQuality,
    max_dimension: maxDimension,
    ...(watermarkSize === undefined ? {} : { watermark_size: watermarkSize }),
    ...(watermarkInset === undefined
      ? {}
      : { watermark_inset: watermarkInset }),
    ...(watermarkOpacity === undefined
      ? {}
      : { watermark_opacity: watermarkOpacity }),
    ...(watermarkImage === undefined
      ? {}
      : { watermark_image: resolve(projectRoot, watermarkImage) }),
  };
}

async function loadYamlFile(filePath: string): Promise<unknown> {
  const content = await readFile(filePath, 'utf-8');
  return parseYaml(content) as unknown;
}

function isSiteConfig(value: unknown): value is RawSiteConfig {
  return typeof value === 'object' && value !== null;
}

function isGalleryConfig(value: unknown): value is RawGalleryConfig {
  return typeof value === 'object' && value !== null;
}

export async function loadSiteConfig(projectRoot: string): Promise<SiteConfig> {
  const filePath = resolve(projectRoot, 'site', 'config', 'site.yaml');

  if (!existsSync(filePath)) {
    // Check for old layout and give a helpful migration message
    const oldPath = resolve(projectRoot, 'config', 'site.yaml');
    if (existsSync(oldPath)) {
      throw new Error(
        `Found config/site.yaml but expected site/config/site.yaml.\n\n` +
          `Obscura now uses a site/ directory for all user content.\n` +
          `Run "npm run migrate" to move your files automatically.`,
      );
    }

    throw new Error(
      `Config file not found: ${filePath}\n\n` +
        `It looks like your site hasn't been initialised yet.\n` +
        `Run "npm run init" to populate site/config/ and site/content/ with example content,\n` +
        `or create site/config/site.yaml manually.`,
    );
  }

  const raw = await loadYamlFile(filePath);

  if (!isSiteConfig(raw)) {
    return DEFAULT_SITE_CONFIG;
  }

  const baseUrl = raw.base_url ?? DEFAULT_SITE_CONFIG.base_url;

  return {
    base_url: baseUrl,
    base_path: extractBasePath(baseUrl),
    title: raw.title ?? DEFAULT_SITE_CONFIG.title,
    description:
      typeof raw.description === 'string' && raw.description.length > 0
        ? raw.description
        : undefined,
    subtitle:
      typeof raw.subtitle === 'string' && raw.subtitle.length > 0
        ? raw.subtitle
        : undefined,
    theme: raw.theme ?? DEFAULT_SITE_CONFIG.theme,
    map_style:
      typeof raw.map_style === 'string' && raw.map_style.trim()
        ? raw.map_style.trim()
        : DEFAULT_MAP_STYLE,
    map_zoom:
      typeof raw.map_zoom === 'number' &&
      raw.map_zoom >= 0 &&
      raw.map_zoom <= 24
        ? raw.map_zoom
        : DEFAULT_MAP_ZOOM,
    recent_shots_count:
      raw.recent_shots_count ?? DEFAULT_SITE_CONFIG.recent_shots_count,
    license: raw.license ?? DEFAULT_LICENSE,
    default_photographer:
      typeof raw.default_photographer === 'string' &&
      raw.default_photographer.length > 0
        ? raw.default_photographer
        : undefined,
    gallery_default_layout:
      raw.gallery_default_layout === 'grid' ||
      raw.gallery_default_layout === 'masonry'
        ? raw.gallery_default_layout
        : DEFAULT_GALLERY_LAYOUT,
    social_links: parseSocialLinks(raw.social_links),
    photo_display_fields: parseDisplayFields(raw.photo_display_fields),
    lightbox_display_fields: parseDisplayFields(raw.lightbox_display_fields),
    hero_image:
      typeof raw.hero_image === 'string' && raw.hero_image.length > 0
        ? raw.hero_image
        : undefined,
    navigation: parseNavigation(raw.navigation),
    images: parseImageConfig(raw.images, projectRoot),
  };
}

export async function loadGalleryConfig(
  projectRoot: string,
): Promise<GalleryConfig> {
  const filePath = resolve(projectRoot, 'site', 'config', 'galleries.yaml');
  const raw = await loadYamlFile(filePath);

  if (!isGalleryConfig(raw) || !Array.isArray(raw.galleries)) {
    return DEFAULT_GALLERY_CONFIG;
  }

  const galleries: GalleryEntry[] = raw.galleries.map(
    (g: RawGalleryEntry): GalleryEntry => {
      const entry: GalleryEntry = {
        slug: g.slug,
        title: g.title,
        listed: g.listed ?? true,
        layout: g.layout,
      };
      if (g.description !== undefined) {
        return { ...entry, description: g.description };
      }
      return entry;
    },
  );

  return { galleries };
}
