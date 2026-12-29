import { extname, basename } from 'node:path';
import { createHash } from 'node:crypto';
import { isPhotoFile } from './sidecar.js';
import type { Message } from './messages.js';

// German transliteration first (Obscura's main audience): Köln → koeln,
// Straße → strasse. Applied after lowercasing, so Ä/Ö/Ü/ẞ are covered too.
const GERMAN: Readonly<Record<string, string>> = {
  ä: 'ae',
  ö: 'oe',
  ü: 'ue',
  ß: 'ss',
};

// Latin letters that don't decompose into base letter + accent under NFD.
const SPECIAL_LATIN: Readonly<Record<string, string>> = {
  æ: 'ae',
  œ: 'oe',
  ø: 'o',
  ł: 'l',
  đ: 'd',
  ð: 'd',
  þ: 'th',
  ı: 'i',
};

/**
 * Turn arbitrary text into a URL slug (see ADR-019):
 * lowercase, German umlauts and ß transliterated, other Latin accents
 * dropped (é → e), non-Latin scripts kept as they are (東京), everything
 * else collapsed into single hyphens. Text that leaves nothing behind
 * (e.g. only emoji) gets a short, stable hash instead of an empty slug.
 */
export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[äöüß]/gu, (c) => GERMAN[c] ?? c)
    .replace(/[æœøłđðþı]/gu, (c) => SPECIAL_LATIN[c] ?? c)
    .normalize('NFD')
    // Strip accents from Latin letters only: in other scripts, combining
    // marks carry meaning (が is か + a mark).
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .replace(/[\s_]+/gu, '-')
    .replace(/[^\p{L}\p{M}\p{N}-]/gu, '')
    .replace(/-{2,}/gu, '-')
    .replace(/^-|-$/gu, '');
  if (slug !== '') return slug;
  return createHash('sha256').update(text).digest('hex').slice(0, 8);
}

/**
 * The slug rules before ADR-019: ASCII only, everything else deleted
 * (Köln → kln). Kept only to recognise old photo slugs as aliases.
 */
export function legacySlugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Groups of differently spelled values that map to the same slug — and thus
 * share one tag or location page — e.g. ["black & white", "black-white"].
 * Case differences alone don't count. Spellings are lowercased.
 */
export function findSlugCollisions(
  values: Iterable<string>,
): readonly (readonly string[])[] {
  const bySlug = new Map<string, Set<string>>();
  for (const value of values) {
    const slug = slugify(value);
    const spellings = bySlug.get(slug) ?? new Set<string>();
    spellings.add(value.toLowerCase());
    bySlug.set(slug, spellings);
  }
  return [...bySlug.values()]
    .filter((spellings) => spellings.size > 1)
    .map((spellings) => [...spellings].sort());
}

/** Derive a photo slug from its filename (without extension). */
export function slugifyFilename(filename: string): string {
  return slugify(basename(filename, extname(filename)));
}

/** Slugify a tag string for use in URLs. */
export function slugifyTag(tag: string): string {
  return slugify(tag);
}

/** Slugify a location string for use in URLs. */
export function slugifyLocation(location: string): string {
  return slugify(location);
}

/**
 * Percent-encode everything outside printable ASCII in a URL or path, so
 * non-Latin slugs (/tags/東京/) produce valid URLs in HTML, srcset, RSS and
 * sitemaps. Already-encoded sequences and reserved characters are left alone.
 */
export function encodeUrlPath(path: string): string {
  return path.replace(/[^\x21-\x7E]/gu, (c) => encodeURIComponent(c));
}

/** Decode one URL path segment; malformed encodings are returned as-is. */
export function decodeUrlSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Build a fully namespaced slug: <gallery-slug>/<photo-slug>
 */
export function namespacedSlug(gallerySlug: string, filename: string): string {
  return `${gallerySlug}/${slugifyFilename(filename)}`;
}

/**
 * A photo reference as a slug: the photo part may be a file name, so it goes
 * through the slug rules, without a photo extension; the gallery part is a
 * folder name from galleries.yaml and stays as written.
 */
export function normalizeReference(reference: string): string {
  const cut = reference.lastIndexOf('/');
  const gallery = cut === -1 ? '' : reference.slice(0, cut + 1);
  const photo = reference.slice(cut + 1);
  const name = isPhotoFile(photo) ? basename(photo, extname(photo)) : photo;
  return gallery + slugify(name);
}

export class SlugIndex {
  /** Full namespaced slug → source file path */
  private readonly fullSlugs = new Map<string, string>();

  /** Bare photo slug → list of gallery slugs that contain it */
  private readonly bareSlugs = new Map<string, string[]>();

  /** Pre-ADR-019 full slug → current full slug, e.g. city/kln → city/koeln */
  private readonly legacyFullSlugs = new Map<string, string>();

  /** Pre-ADR-019 bare slug → current full slugs */
  private readonly legacyBareSlugs = new Map<string, string[]>();

  /** Outdated slug as written → current full slug, for deprecation warnings */
  private readonly usedLegacySlugs = new Map<string, string>();

  register(gallerySlug: string, filename: string, sourcePath: string): string {
    const photoSlug = slugifyFilename(filename);
    const full = `${gallerySlug}/${photoSlug}`;

    if (this.fullSlugs.has(full)) {
      throw new Error(
        `Duplicate photo slug "${full}": "${sourcePath}" conflicts with "${this.fullSlugs.get(full) ?? ''}"`,
      );
    }

    this.fullSlugs.set(full, sourcePath);

    const existing = this.bareSlugs.get(photoSlug);
    if (existing) {
      existing.push(gallerySlug);
    } else {
      this.bareSlugs.set(photoSlug, [gallerySlug]);
    }

    // Keep the slug this photo had under the old rules working as an alias.
    const legacy = legacySlugify(basename(filename, extname(filename)));
    if (legacy !== '' && legacy !== photoSlug) {
      this.legacyFullSlugs.set(`${gallerySlug}/${legacy}`, full);
      const targets = this.legacyBareSlugs.get(legacy);
      if (targets) targets.push(full);
      else this.legacyBareSlugs.set(legacy, [full]);
    }

    return full;
  }

  /**
   * Resolve a slug reference (from a shortcode or `hero_image`).
   * Accepts either a full namespaced slug or a bare photo slug, current or
   * pre-ADR-019 (outdated slugs are recorded, see `outdatedSlugWarnings`).
   * The photo part may also be its file name (`usa/LIMG_8634.jpg`): it goes
   * through the same slug rules (obscura-zvsy).
   * Throws on non-existent or ambiguous bare slugs.
   */
  resolve(reference: string): string {
    const slug = normalizeReference(reference);
    // Full namespaced slug
    if (slug.includes('/')) {
      if (this.fullSlugs.has(slug)) return slug;
      const current = this.legacyFullSlugs.get(slug);
      if (current === undefined) {
        throw new Error(`Photo not found: "${reference}"`);
      }
      this.usedLegacySlugs.set(slug, current);
      return current;
    }

    // Bare slug — check for ambiguity
    const galleries = this.bareSlugs.get(slug);
    if (!galleries || galleries.length === 0) {
      return this.resolveLegacyBare(slug, reference);
    }
    if (galleries.length > 1) {
      const locations = galleries.map((g) => `${g}/${slug}`).join(', ');
      throw new Error(
        `Ambiguous photo slug "${reference}" — exists in multiple galleries: ${locations}. Use the full namespaced slug instead.`,
      );
    }
    const gallery = galleries[0];
    if (!gallery) {
      throw new Error(`Photo not found: "${reference}"`);
    }
    return `${gallery}/${slug}`;
  }

  private resolveLegacyBare(slug: string, reference: string): string {
    const targets = this.legacyBareSlugs.get(slug) ?? [];
    if (targets.length > 1) {
      throw new Error(
        `Ambiguous photo slug "${reference}" — exists in multiple galleries: ${targets.join(', ')}. Use the full namespaced slug instead.`,
      );
    }
    const current = targets[0];
    if (current === undefined) {
      throw new Error(`Photo not found: "${reference}"`);
    }
    this.usedLegacySlugs.set(slug, current);
    return current;
  }

  /** One warning per outdated slug that was resolved through an alias. */
  outdatedSlugWarnings(): Message[] {
    return [...this.usedLegacySlugs].map(([old, current]) => ({
      kind: 'warning',
      text: `Photo slug "${old}" is outdated — use "${current}" instead.`,
      details: [
        'Slugs now keep umlauts and accents (Köln → koeln); the old slug ' +
          'still works for now but will be removed in a future version.',
      ],
    }));
  }

  has(slug: string): boolean {
    return this.fullSlugs.has(slug);
  }

  getSourcePath(slug: string): string | undefined {
    return this.fullSlugs.get(slug);
  }

  get size(): number {
    return this.fullSlugs.size;
  }
}

/**
 * The warning for tags or locations whose spellings share one URL (see
 * findSlugCollisions).
 */
export function slugCollisionWarning(
  kind: 'Tags' | 'Locations',
  spellings: readonly string[],
): Message {
  return {
    kind: 'warning',
    text: `${kind} ${spellings.map((s) => `"${s}"`).join(' and ')} have the same URL and are shown on one page.`,
    details: [
      'Use one spelling if they are meant to be the same; otherwise rename one.',
    ],
  };
}

/**
 * Extract the bare photo slug from a namespaced slug (gallery/photo → photo).
 */
export function bareSlug(namespacedSlug: string): string {
  const parts = namespacedSlug.split('/');
  return parts.length > 1 ? parts.slice(1).join('/') : namespacedSlug;
}
