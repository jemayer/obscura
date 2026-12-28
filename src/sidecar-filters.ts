import type { EditableField, SidecarEditTarget } from './sidecar-edit.js';

/** Which photos the sidecar editor lists. */
export type SidecarFilter = EditableField | 'all' | 'incomplete' | 'hidden';

/** The order `f` steps through. */
export const SIDECAR_FILTERS: readonly SidecarFilter[] = [
  'all',
  'incomplete',
  'title',
  'location',
  'caption',
  'tags',
  'hidden',
];

export const FILTER_LABELS: Readonly<Record<SidecarFilter, string>> = {
  all: 'all photos',
  incomplete: 'incomplete',
  title: 'missing title',
  location: 'missing location',
  caption: 'missing caption',
  tags: 'missing tags',
  hidden: 'hidden photos',
};

/** The fields a filter can look at. */
export interface FilterValues {
  readonly title: string;
  readonly location: string;
  readonly caption: string;
  readonly tags: readonly string[];
  /** False for a hidden photo; absent counts as listed. */
  readonly listed?: boolean;
}

/** Title, location, caption or tags still empty. */
export function isIncomplete(values: FilterValues): boolean {
  return (
    values.title === '' ||
    values.location === '' ||
    values.caption === '' ||
    values.tags.length === 0
  );
}

export function matchesFilter(
  values: FilterValues,
  filter: SidecarFilter,
): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'incomplete':
      return isIncomplete(values);
    case 'tags':
      return values.tags.length === 0;
    case 'hidden':
      return values.listed === false;
    default:
      return values[filter] === '';
  }
}

export interface GalleryCount {
  readonly photos: number;
  readonly incomplete: number;
  /** Photos with `listed: false` (obscura-qtes). */
  readonly hidden: number;
}

/** Photos, incomplete and hidden photos per gallery slug. */
export function galleryCounts(
  targets: readonly SidecarEditTarget[],
): ReadonlyMap<string, GalleryCount> {
  const counts = new Map<string, GalleryCount>();
  for (const t of targets) {
    const c = counts.get(t.gallerySlug) ?? {
      photos: 0,
      incomplete: 0,
      hidden: 0,
    };
    counts.set(t.gallerySlug, {
      photos: c.photos + 1,
      incomplete: c.incomplete + (isIncomplete(t.currentValues) ? 1 : 0),
      hidden: c.hidden + (t.currentValues.listed === false ? 1 : 0),
    });
  }
  return counts;
}
