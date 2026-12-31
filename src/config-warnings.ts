import { MAX_HERO_IMAGES, heroImages, isHeroReference } from './hero-image.js';
import { errorText, valueText, type Message } from './messages.js';
import type { SlugIndex } from './slugs.js';
import {
  ALL_DISPLAY_FIELDS,
  SOCIAL_PLATFORMS,
  type GalleryEntry,
  type ImageConfig,
  type SiteConfig,
} from './types.js';

/**
 * Warnings about settings in site.yaml and galleries.yaml without effect:
 * misspelled names, unknown values, incomplete entries (obscura-06x4).
 * config.ts falls back to a default for each; here the user is told.
 */

const FILE = 'site/config/site.yaml';
const GALLERIES_FILE = 'site/config/galleries.yaml';

/** Every setting. Typed, so a new one in SiteConfig can't be forgotten. */
const SETTINGS: Readonly<Record<Exclude<keyof SiteConfig, 'base_path'>, true>> =
  {
    base_url: true,
    title: true,
    subtitle: true,
    description: true,
    language: true,
    theme: true,
    recent_shots_count: true,
    hero_image: true,
    license: true,
    default_photographer: true,
    read_gps_from_files: true,
    gallery_default_layout: true,
    photo_display_fields: true,
    lightbox_display_fields: true,
    navigation: true,
    social_links: true,
    images: true,
    allow_config_edits: true,
  };

const IMAGE_SETTINGS: Readonly<Record<keyof ImageConfig, true>> = {
  breakpoints: true,
  webp_quality: true,
  max_dimension: true,
};

const GALLERY_FIELDS: Readonly<Record<keyof GalleryEntry, true>> = {
  slug: true,
  title: true,
  description: true,
  listed: true,
  layout: true,
};

type Mapping = Readonly<Record<string, unknown>>;

function isMapping(value: unknown): value is Mapping {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function warning(text: string, detail: string, file = FILE): Message {
  return { kind: 'warning', text: `${file}: ${text}`, details: [detail] };
}

/** Typing mistakes between two words (Levenshtein distance). */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const [i, charA] of Array.from(a).entries()) {
    const next = [i + 1];
    for (const [j, charB] of Array.from(b).entries()) {
      next.push(
        Math.min(
          (row[j + 1] ?? 0) + 1,
          (next[j] ?? 0) + 1,
          (row[j] ?? 0) + (charA === charB ? 0 : 1),
        ),
      );
    }
    row = next;
  }
  return row[b.length] ?? 0;
}

/** The known name a misspelled one was probably meant to be. */
function closest(name: string, known: readonly string[]): string | undefined {
  return known.find((k) => distance(name, k) <= 2);
}

function unknownSettings(
  settings: Mapping,
  known: readonly string[],
  prefix = '',
): Message[] {
  return Object.keys(settings)
    .filter((name) => !known.includes(name))
    .map((name) => {
      const meant = closest(name, known);
      return warning(
        `unknown setting "${prefix}${name}" has no effect.`,
        meant === undefined
          ? 'All settings are listed in docs/configuration.md.'
          : `Did you mean "${prefix}${meant}"?`,
      );
    });
}

function isUnknownLayout(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  return value !== 'masonry' && value !== 'grid';
}

function layoutWarnings(value: unknown): Message[] {
  if (!isUnknownLayout(value)) return [];
  return [
    warning(
      `gallery_default_layout "${valueText(value)}" is unknown, masonry is used.`,
      'Write masonry or grid.',
    ),
  ];
}

/** A photo called 48.jpg, written without quotes, is a number in YAML. */
function heroImageTypeWarnings(value: unknown): Message[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return heroImageEntryWarnings(value);
  const entries: readonly unknown[] = value;
  const references = entries.filter(isHeroReference).length;
  return [
    ...entries.flatMap((entry) =>
      isEmpty(entry)
        ? [
            warning(
              'hero_image has an empty entry, which has no effect.',
              'Name a photo there, or remove the line.',
            ),
          ]
        : heroImageEntryWarnings(entry),
    ),
    ...(references > MAX_HERO_IMAGES
      ? [
          warning(
            `hero_image lists ${String(references)} photos, only the first ${String(MAX_HERO_IMAGES)} are used.`,
            'Name the main photo and one to stand beside it.',
          ),
        ]
      : []),
  ];
}

function isEmpty(value: unknown): boolean {
  return (
    value === null || (typeof value === 'string' && value.trim().length === 0)
  );
}

function heroImageEntryWarnings(value: unknown): Message[] {
  if (typeof value === 'string') return [];
  return [
    warning(
      `hero_image "${valueText(value)}" is not a text and has no effect.`,
      'Write it as "gallery-slug/photo-slug", in quotes.',
    ),
  ];
}

/** The entries of a list setting; a warning when it is something else. */
function listEntries(
  settings: Mapping,
  name: keyof typeof SETTINGS,
): { entries: readonly unknown[]; warnings: Message[] } {
  const value = settings[name];
  if (Array.isArray(value)) return { entries: value, warnings: [] };
  if (value === undefined || value === null) {
    return { entries: [], warnings: [] };
  }
  return {
    entries: [],
    warnings: [
      warning(
        `${name} is not a list and has no effect.`,
        'docs/configuration.md shows how to write it.',
      ),
    ],
  };
}

function displayFieldWarnings(
  settings: Mapping,
  name: 'photo_display_fields' | 'lightbox_display_fields',
): Message[] {
  const { entries, warnings } = listEntries(settings, name);
  const known: readonly string[] = [
    'exif',
    ...ALL_DISPLAY_FIELDS.flatMap((field) => [field, `-${field}`]),
  ];
  const unknown = entries.map(valueText).filter((f) => !known.includes(f));
  if (unknown.length === 0) return warnings;
  const names = unknown.map((f) => `"${f}"`).join(', ');
  return [
    warning(
      `${name} has ${unknown.length === 1 ? 'an unknown name' : 'unknown names'}: ${names}.`,
      unknown.every((f) => f === '-exif')
        ? 'To leave these out, write -date, -camera, -lens and -settings.'
        : `Known names: ${ALL_DISPLAY_FIELDS.join(', ')}, and exif for the first four.`,
    ),
  ];
}

/** Whether an entry has a text under this name. */
function has(entry: unknown, name: string): boolean {
  if (!isMapping(entry)) return false;
  const value = entry[name];
  return typeof value === 'string' && value !== '';
}

function socialLinkWarnings(settings: Mapping): Message[] {
  const { entries, warnings } = listEntries(settings, 'social_links');
  const platforms: readonly string[] = SOCIAL_PLATFORMS;
  return [
    ...warnings,
    ...entries.flatMap((entry, i) => {
      const leftOut = `social link ${String(i + 1)} is left out:`;
      const missing = ['platform', 'url'].find((name) => !has(entry, name));
      if (missing !== undefined) {
        return [
          warning(
            `${leftOut} it has no ${missing}.`,
            'Every link needs a platform and a url.',
          ),
        ];
      }
      const platform = isMapping(entry) ? valueText(entry['platform']) : '';
      if (platforms.includes(platform)) return [];
      return [
        warning(
          `${leftOut} unknown platform "${platform}".`,
          `Known platforms: ${platforms.join(', ')}.`,
        ),
      ];
    }),
  ];
}

function menuWarnings(settings: Mapping): Message[] {
  const { entries, warnings } = listEntries(settings, 'navigation');
  return [
    ...warnings,
    ...entries.flatMap((entry, i) => {
      const missing = ['label', 'url'].find((name) => !has(entry, name));
      if (missing === undefined) return [];
      return [
        warning(
          `menu entry ${String(i + 1)} is left out: it has no ${missing}.`,
          'Every entry in navigation needs a label and a url.',
        ),
      ];
    }),
  ];
}

function readGpsWarnings(settings: Mapping): readonly Message[] {
  if (!('read_gps_from_files' in settings)) return [];
  const value = settings['read_gps_from_files'];
  if (typeof value === 'boolean') return [];
  return [
    warning(
      `read_gps_from_files "${valueText(value)}" counts as false.`,
      'GPS coordinates are not read from photos. Write true to read them, or false.',
    ),
  ];
}

/** `raw` is site.yaml as parsed, before defaults. */
export function siteConfigWarnings(raw: unknown): readonly Message[] {
  if (!isMapping(raw)) return []; // allow_config_edits warns about that
  const images = raw['images'];
  return [
    ...unknownSettings(raw, Object.keys(SETTINGS)),
    ...(isMapping(images)
      ? unknownSettings(images, Object.keys(IMAGE_SETTINGS), 'images.')
      : []),
    ...heroImageTypeWarnings(raw['hero_image']),
    ...readGpsWarnings(raw),
    ...layoutWarnings(raw['gallery_default_layout']),
    ...displayFieldWarnings(raw, 'photo_display_fields'),
    ...displayFieldWarnings(raw, 'lightbox_display_fields'),
    ...menuWarnings(raw),
    ...socialLinkWarnings(raw),
  ];
}

/** `raw` is one entry of galleries.yaml as parsed. */
export function galleryEntryWarnings(raw: unknown): readonly Message[] {
  if (!isMapping(raw)) return [];
  const known = Object.keys(GALLERY_FIELDS);
  const where = `in gallery "${valueText(raw['slug'])}"`;
  const layout = raw['layout'];
  return [
    ...Object.keys(raw)
      .filter((name) => !known.includes(name))
      .map((name) => {
        const meant = closest(name, known);
        return warning(
          `unknown field "${name}" ${where} has no effect.`,
          meant === undefined
            ? `Known fields: ${known.join(', ')}.`
            : `Did you mean "${meant}"?`,
          GALLERIES_FILE,
        );
      }),
    ...(isUnknownLayout(layout)
      ? [
          warning(
            `layout "${valueText(layout)}" ${where} is unknown, the default layout is used.`,
            'Write masonry or grid.',
            GALLERIES_FILE,
          ),
        ]
      : []),
  ];
}

/**
 * A hero_image that no photo has, or several: the homepage then shows a
 * photo selectHeroImage() picks (obscura-vurt). An outdated slug is recorded
 * in the index, which warns about it on its own.
 */
export function heroImageWarnings(
  heroImage: SiteConfig['hero_image'],
  slugIndex: SlugIndex,
): readonly Message[] {
  const warnings: Message[] = [];
  const found = new Set<string>();
  for (const reference of heroImages(heroImage)) {
    try {
      const slug = slugIndex.resolve(reference);
      if (found.has(slug)) {
        warnings.push(
          warning(
            `hero_image names the photo "${reference}" twice.`,
            'The homepage shows it once.',
          ),
        );
      }
      found.add(slug);
    } catch (error: unknown) {
      warnings.push(
        warning(
          `hero_image can't be used. ${errorText(error)}`,
          'The homepage shows a photo Obscura picks until you correct it.',
        ),
      );
    }
  }
  return warnings;
}
