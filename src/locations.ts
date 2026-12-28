import { groupPhotos } from './photo-groups.js';
import { slugifyLocation } from './slugs.js';
import type { Gallery, LocationPage } from './types.js';

/**
 * One LocationPage per location across the given galleries, grouped by slug
 * and sorted alphabetically; photos newest first.
 */
export function buildLocationPages(
  galleries: readonly Gallery[],
): readonly LocationPage[] {
  return groupPhotos(
    galleries,
    (p) => [p.metadata.location],
    slugifyLocation,
  ).map(({ name, slug, photos }) => ({ location: name, slug, photos }));
}
