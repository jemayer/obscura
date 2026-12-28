import { groupPhotos } from './photo-groups.js';
import { slugifyTag } from './slugs.js';
import type { Gallery, TagPage } from './types.js';

/**
 * One TagPage per tag across the given galleries, grouped by slug and sorted
 * alphabetically; photos newest first.
 */
export function buildTagPages(
  galleries: readonly Gallery[],
): readonly TagPage[] {
  return groupPhotos(galleries, (p) => p.metadata.tags, slugifyTag).map(
    ({ name, slug, photos }) => ({ tag: name, slug, photos }),
  );
}
