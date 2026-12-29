import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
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
import {
  ALL_DISPLAY_FIELDS,
  EXIF_SUB_FIELDS,
  SOCIAL_PLATFORMS,
} from './types.js';
import { galleryEntryWarnings, siteConfigWarnings } from './config-warnings.js';
import { DEFAULT_LANGUAGE, checkLanguage } from './language.js';
import { ErrorWithDetails, valueText, type Message } from './messages.js';
import { parseListed } from './sidecar-values.js';
import { parseYamlFile } from './yaml-errors.js';
import { galleryListedValueWarning } from './hidden-photos.js';
import {
  allowConfigEditsValue,
  allowConfigEditsWarning,
  parseAllowConfigEdits,
  type ConfigEditsSetting,
} from './config-edit.js';

const DEFAULT_IMAGE_CONFIG: ImageConfig = {
  breakpoints: [400, 800, 1200, 2400],
  webp_quality: 85,
  max_dimension: 2400,
};

const DEFAULT_LICENSE = 'all-rights-reserved';

const DEFAULT_GALLERY_LAYOUT: GalleryLayout = 'masonry';

const VALID_SOCIAL_PLATFORMS: readonly string[] = SOCIAL_PLATFORMS;

/** Whether `value` names a social platform Obscura has an icon for. */
export function isSocialPlatform(value: string): value is SocialPlatform {
  return VALID_SOCIAL_PLATFORMS.includes(value);
}

/**
 * The `language` from site.yaml as a canonical BCP 47 tag (`de-ch` → `de-CH`),
 * or undefined when it isn't set. A malformed tag (`de_DE`), an unknown one
 * (`xx`, `de-XX`) or a non-string is a config error: a wrong `lang` would
 * quietly break hyphenation and screen readers.
 */
function parseLanguage(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const shown = JSON.stringify(value);
  const advice = 'Use a language tag such as en, de or de-CH.';
  if (typeof value !== 'string') {
    throw new Error(`Invalid language in site.yaml: ${shown}. ${advice}`);
  }
  const check = checkLanguage(value);
  if (check.ok) return check.tag;
  if (check.reason === 'unknown') {
    throw new Error(`Unknown language in site.yaml: ${shown}. ${advice}`);
  }
  const hint = value.includes('_')
    ? ` Did you mean "${value.replaceAll('_', '-')}"?`
    : '';
  throw new Error(`Invalid language in site.yaml: ${shown}. ${advice}${hint}`);
}

const LANGUAGE_NOTICE: Message = {
  kind: 'notice',
  text: `No language set in site.yaml, falling back to "${DEFAULT_LANGUAGE}" as a default.`,
  details: [
    'Add language: (en, de, de-CH, …) to declare the language of your texts.',
  ],
};

const DEFAULT_SITE_CONFIG: SiteConfig = {
  base_url: 'http://localhost:3000',
  base_path: '',
  title: 'My Photography',
  theme: 'editorial',
  language: DEFAULT_LANGUAGE,
  recent_shots_count: 12,
  images: DEFAULT_IMAGE_CONFIG,
  license: DEFAULT_LICENSE,
  read_gps_from_files: false,
  gallery_default_layout: DEFAULT_GALLERY_LAYOUT,
  social_links: [],
  photo_display_fields: ALL_DISPLAY_FIELDS,
  lightbox_display_fields: ALL_DISPLAY_FIELDS,
  allow_config_edits: true,
};

const DEFAULT_GALLERY_CONFIG: GalleryConfig = {
  galleries: [{ slug: 'post-assets', title: 'Post Assets', listed: false }],
};

/**
 * Whether loadGalleryConfig fell back to the built-in default, because
 * galleries.yaml has no galleries list.
 */
export function isDefaultGalleryConfig(config: GalleryConfig): boolean {
  return config === DEFAULT_GALLERY_CONFIG;
}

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
  language?: unknown;
  recent_shots_count?: number;
  license?: string;
  default_photographer?: string;
  read_gps_from_files?: unknown;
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
}

interface RawGalleryEntry {
  slug: string;
  title: string;
  description?: string;
  listed?: unknown;
  layout?: unknown;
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
 * Drops entries with unrecognised platforms or missing URLs;
 * siteConfigWarnings() tells the user.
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
export function parseImageConfig(raw: RawImageConfig | undefined): ImageConfig {
  const breakpoints = raw?.breakpoints ?? DEFAULT_IMAGE_CONFIG.breakpoints;
  const webpQuality = raw?.webp_quality ?? DEFAULT_IMAGE_CONFIG.webp_quality;
  const maxDimension = raw?.max_dimension ?? DEFAULT_IMAGE_CONFIG.max_dimension;

  if (!Number.isInteger(maxDimension) || maxDimension <= 0) {
    throw new Error(
      `images.max_dimension must be a positive integer, got: ${String(maxDimension)}`,
    );
  }

  return {
    breakpoints,
    webp_quality: webpQuality,
    max_dimension: maxDimension,
  };
}

/**
 * Warnings about an image config that is valid but probably not what was
 * meant. The build reports them; parsing stays silent.
 */
export function imageConfigWarnings(config: ImageConfig): readonly Message[] {
  const { breakpoints, max_dimension: maxDimension } = config;
  const smallestBreakpoint =
    breakpoints.length > 0 ? Math.min(...breakpoints) : 0;
  if (maxDimension >= smallestBreakpoint) return [];
  return [
    {
      kind: 'warning',
      text:
        `images.max_dimension (${String(maxDimension)}) is smaller than the ` +
        `smallest breakpoint (${String(smallestBreakpoint)}).`,
      details: [
        `Every breakpoint will be skipped and photos will get a single variant no larger than ${String(maxDimension)}px.`,
      ],
    },
  ];
}

/** `path` is the file relative to the project, as errors show it. */
async function loadYamlFile(
  projectRoot: string,
  path: string,
): Promise<unknown> {
  return parseYamlFile(
    await readFile(resolve(projectRoot, path), 'utf-8'),
    path,
  );
}

function isSiteConfig(value: unknown): value is RawSiteConfig {
  return typeof value === 'object' && value !== null;
}

function isGalleryConfig(value: unknown): value is RawGalleryConfig {
  return typeof value === 'object' && value !== null;
}

/** The site config, plus notices about defaults it fell back to. */
export interface LoadedSiteConfig {
  readonly config: SiteConfig;
  /** Informational lines for the build output, e.g. a defaulted language. */
  readonly notices: readonly Message[];
  /** Warnings about names and values that were not understood. */
  readonly warnings: readonly Message[];
  /** allow_config_edits as understood, for tools that explain why it's off. */
  readonly configEdits: ConfigEditsSetting;
  /** allow_config_edits as written, quoted in warnings (see valueText). */
  readonly configEditsValue: string;
}

export async function loadSiteConfig(projectRoot: string): Promise<SiteConfig> {
  return (await loadSiteConfigWithNotices(projectRoot)).config;
}

export async function loadSiteConfigWithNotices(
  projectRoot: string,
): Promise<LoadedSiteConfig> {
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

  const raw = await loadYamlFile(projectRoot, 'site/config/site.yaml');
  const configEdits = parseAllowConfigEdits(raw);
  const configEditsValue = valueText(allowConfigEditsValue(raw));
  const warnings = [
    ...(configEdits === 'unreadable'
      ? [allowConfigEditsWarning(configEditsValue)]
      : []),
    ...siteConfigWarnings(raw),
  ];

  if (!isSiteConfig(raw)) {
    return {
      config: {
        ...DEFAULT_SITE_CONFIG,
        allow_config_edits: configEdits === 'on',
      },
      notices: [LANGUAGE_NOTICE],
      warnings,
      configEdits,
      configEditsValue,
    };
  }

  const baseUrl = raw.base_url ?? DEFAULT_SITE_CONFIG.base_url;

  const language = parseLanguage(raw.language);
  const notices = language === undefined ? [LANGUAGE_NOTICE] : [];

  const config: SiteConfig = {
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
    language: language ?? DEFAULT_LANGUAGE,
    recent_shots_count:
      raw.recent_shots_count ?? DEFAULT_SITE_CONFIG.recent_shots_count,
    license: raw.license ?? DEFAULT_LICENSE,
    default_photographer:
      typeof raw.default_photographer === 'string' &&
      raw.default_photographer.length > 0
        ? raw.default_photographer
        : undefined,
    read_gps_from_files: raw.read_gps_from_files === true,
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
    images: parseImageConfig(raw.images),
    allow_config_edits: configEdits === 'on',
  };
  return { config, notices, warnings, configEdits, configEditsValue };
}

export async function loadGalleryConfig(
  projectRoot: string,
): Promise<GalleryConfig> {
  return (await loadGalleryConfigWithWarnings(projectRoot)).config;
}

/**
 * galleries.yaml, and a warning for each `listed` that isn't true or false:
 * only false unlists a gallery, as in a photo's sidecar (obscura-cgf1).
 * Also for unknown fields and layouts (obscura-06x4).
 */
export async function loadGalleryConfigWithWarnings(
  projectRoot: string,
): Promise<{ config: GalleryConfig; warnings: Message[] }> {
  const path = 'site/config/galleries.yaml';
  if (!existsSync(resolve(projectRoot, path))) {
    throw new ErrorWithDetails(`Config file not found: ${path}`, [
      'Create it with an entry for each folder in site/content/photos/, for example:',
      '  galleries:',
      '    - slug: street',
      '      title: "Street Photography"',
    ]);
  }
  const raw = await loadYamlFile(projectRoot, path);

  if (!isGalleryConfig(raw) || !Array.isArray(raw.galleries)) {
    return { config: DEFAULT_GALLERY_CONFIG, warnings: [] };
  }

  const warnings: Message[] = [];
  const galleries: GalleryEntry[] = raw.galleries.map((g): GalleryEntry => {
    const listed = parseListed(g.listed);
    if (listed === 'invalid') {
      warnings.push(galleryListedValueWarning(g.slug, g.listed));
    }
    warnings.push(...galleryEntryWarnings(g));
    const entry: GalleryEntry = {
      slug: g.slug,
      title: g.title,
      listed: listed !== false,
      layout:
        g.layout === 'grid' || g.layout === 'masonry' ? g.layout : undefined,
    };
    if (g.description !== undefined) {
      return { ...entry, description: g.description };
    }
    return entry;
  });

  return { config: { galleries }, warnings };
}
