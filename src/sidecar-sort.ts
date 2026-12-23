import type { SidecarEditTarget } from './sidecar-edit.js';

/** The orders of the sidecar editor's photo list. */
export type SidecarSort = 'name' | 'newest' | 'oldest' | 'title';

/** The order `s` steps through; the first is the default. */
export const SIDECAR_SORTS: readonly SidecarSort[] = [
  'name',
  'newest',
  'oldest',
  'title',
];

export const SORT_LABELS: Readonly<Record<SidecarSort, string>> = {
  name: 'by file name',
  newest: 'newest first',
  oldest: 'oldest first',
  title: 'by title',
};

const byFilename = (a: SidecarEditTarget, b: SidecarEditTarget): number =>
  a.filename < b.filename ? -1 : a.filename > b.filename ? 1 : 0;

/** Compares by key; photos without one (undefined) go last, by file name. */
function lastIfMissing<K>(
  key: (t: SidecarEditTarget) => K | undefined,
  compare: (a: K, b: K) => number,
): (a: SidecarEditTarget, b: SidecarEditTarget) => number {
  return (a, b) => {
    const ka = key(a);
    const kb = key(b);
    if (ka === undefined || kb === undefined) {
      if (ka !== undefined) return -1;
      if (kb !== undefined) return 1;
      return byFilename(a, b);
    }
    return compare(ka, kb) || byFilename(a, b);
  };
}

const time = (t: SidecarEditTarget): number | undefined =>
  t.currentValues.date?.getTime();
const title = (t: SidecarEditTarget): string | undefined =>
  t.currentValues.title === '' ? undefined : t.currentValues.title;

const COMPARE: Readonly<
  Record<SidecarSort, (a: SidecarEditTarget, b: SidecarEditTarget) => number>
> = {
  name: byFilename,
  newest: lastIfMissing(time, (a, b) => b - a),
  oldest: lastIfMissing(time, (a, b) => a - b),
  title: lastIfMissing(title, (a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' }),
  ),
};

/**
 * The given photo indices in `sort` order, galleries kept together in the
 * order they first appear.
 */
export function sortTargets(
  targets: readonly SidecarEditTarget[],
  indices: readonly number[],
  sort: SidecarSort,
): readonly number[] {
  const galleryRank = new Map<string, number>();
  for (const t of targets) {
    if (!galleryRank.has(t.gallerySlug)) {
      galleryRank.set(t.gallerySlug, galleryRank.size);
    }
  }
  const rank = (t: SidecarEditTarget): number =>
    galleryRank.get(t.gallerySlug) ?? 0;
  return indices
    .flatMap((i) => {
      const t = targets[i];
      return t ? [{ i, t }] : [];
    })
    .sort((a, b) => rank(a.t) - rank(b.t) || COMPARE[sort](a.t, b.t))
    .map(({ i }) => i);
}
