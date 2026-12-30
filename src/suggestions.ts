import { slugify, slugifyLocation, slugifyTag } from './slugs.js';
import type { SidecarEditTarget } from './sidecar-edit.js';

/**
 * Tag, location and photographer suggestions for the sidecar editors. Grouped
 * by slug, the way the build groups them into tag and location pages, so
 * "Berlin" and "berlin" are one suggestion in the spelling most photos use.
 */

export type Slugify = (value: string) => string;

export interface Suggestion {
  readonly value: string;
  readonly slug: string;
  readonly count: number;
}

export interface RankOptions {
  /** Values to leave out (compared by slug), e.g. tags the photo has. */
  readonly exclude?: readonly string[];
  /** Shown first when nothing is typed: the previous photo's value. */
  readonly previous?: string;
  readonly limit?: number;
}

const DEFAULT_LIMIT = 5;

/** Lowercase without accents, for matching only. */
function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}+/gu, '');
}

function startsAWord(haystack: string, needle: string): boolean {
  if (haystack.startsWith(needle)) return true;
  return [' ', ',', '-'].some((sep) => haystack.includes(sep + needle));
}

/** One entry per slug, most used first; spelling = the most used one. */
export function buildPool(
  values: readonly string[],
  slugify: Slugify,
): readonly Suggestion[] {
  const groups = new Map<string, Map<string, number>>();
  for (const value of values) {
    if (value.trim() === '') continue;
    const slug = slugify(value);
    const spellings = groups.get(slug) ?? new Map<string, number>();
    spellings.set(value, (spellings.get(value) ?? 0) + 1);
    groups.set(slug, spellings);
  }
  const pool: Suggestion[] = [];
  for (const [slug, spellings] of groups) {
    let best = '';
    let bestCount = 0;
    let total = 0;
    for (const [spelling, count] of spellings) {
      total += count;
      if (count > bestCount) {
        best = spelling;
        bestCount = count;
      }
    }
    pool.push({ value: best, slug, count: total });
  }
  // Stable sort: equal counts keep the order they were first seen in.
  return pool.sort((a, b) => b.count - a.count);
}

/**
 * Suggestions for what has been typed so far: matches at the start of a
 * word first, then matches anywhere; most used first within each group.
 * Case and accents don't matter.
 */
export function rankSuggestions(
  pool: readonly Suggestion[],
  query: string,
  slugify: Slugify,
  options: RankOptions = {},
): readonly Suggestion[] {
  const excluded = new Set((options.exclude ?? []).map(slugify));
  const candidates = pool.filter((s) => !excluded.has(s.slug));
  const limit = options.limit ?? DEFAULT_LIMIT;
  const q = fold(query.trim());

  if (q === '') {
    const previous =
      options.previous !== undefined && options.previous !== ''
        ? slugify(options.previous)
        : undefined;
    const first = candidates.filter((s) => s.slug === previous);
    const rest = candidates.filter((s) => s.slug !== previous);
    return [...first, ...rest].slice(0, limit);
  }

  const wordStart: Suggestion[] = [];
  const anywhere: Suggestion[] = [];
  for (const s of candidates) {
    const value = fold(s.value);
    if (startsAWord(value, q) || startsAWord(s.slug, q)) wordStart.push(s);
    else if (value.includes(q) || s.slug.includes(q)) anywhere.push(s);
  }
  return [...wordStart, ...anywhere].slice(0, limit);
}

/** The existing spelling of a value with the same slug, else `typed`. */
export function canonicalSpelling(
  pool: readonly Suggestion[],
  typed: string,
  slugify: Slugify,
): string {
  const slug = slugify(typed);
  return pool.find((s) => s.slug === slug)?.value ?? typed;
}

/**
 * An existing value whose slug differs from `typed`'s only by hyphens
 * (`streetphotography` vs `street-photography`): likely meant to be the same.
 */
export function similarTo(
  pool: readonly Suggestion[],
  typed: string,
  slugify: Slugify,
): Suggestion | undefined {
  const slug = slugify(typed);
  const bare = slug.replaceAll('-', '');
  return pool.find(
    (s) => s.slug !== slug && s.slug.replaceAll('-', '') === bare,
  );
}

/** Comma-separated tag input → lowercase tags, no empties, no duplicates. */
export function parseTagInput(input: string): readonly string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const piece of input.split(',')) {
    const tag = piece.trim().toLowerCase();
    if (tag === '') continue;
    const slug = slugifyTag(tag);
    if (seen.has(slug)) continue;
    seen.add(slug);
    tags.push(tag);
  }
  return tags;
}

/** The pools from every photo's sidecar. */
export function poolsFromTargets(targets: readonly SidecarEditTarget[]): {
  readonly tags: readonly Suggestion[];
  readonly locations: readonly Suggestion[];
  readonly photographers: readonly Suggestion[];
} {
  return {
    tags: buildPool(
      targets.flatMap((t) => t.currentValues.tags),
      slugifyTag,
    ),
    locations: buildPool(
      targets.map((t) => t.currentValues.location),
      slugifyLocation,
    ),
    photographers: buildPool(
      targets.map((t) => t.currentValues.photographer ?? ''),
      slugify,
    ),
  };
}
