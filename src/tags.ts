import { slugifyTag } from './slugs.js';
import type { Gallery, TagPage } from './types.js';

/**
 * Collect all unique tags across all galleries and build a TagPage for each.
 * Photos are sorted by date descending within each tag.
 */
export function buildTagPages(
  galleries: readonly Gallery[],
): readonly TagPage[] {
  const tagMap = new Map<
    string,
    {
      tag: string;
      photos: {
        photo: (typeof galleries)[number]['photos'][number];
        gallery: Gallery;
      }[];
    }
  >();

  for (const gallery of galleries) {
    for (const photo of gallery.photos) {
      for (const tag of photo.metadata.tags) {
        // Group by slug, so spellings that share a URL share one page. The
        // first spelling seen (lowercased) is the one displayed.
        const slug = slugifyTag(tag);
        let entry = tagMap.get(slug);
        if (!entry) {
          entry = { tag: tag.toLowerCase(), photos: [] };
          tagMap.set(slug, entry);
        }
        entry.photos.push({ photo, gallery });
      }
    }
  }

  const tagPages: TagPage[] = [];

  for (const [slug, { tag, photos }] of tagMap) {
    const sorted = [...photos].sort((a, b) => {
      const dateA = a.photo.metadata.date ?? a.photo.exif.date ?? new Date(0);
      const dateB = b.photo.metadata.date ?? b.photo.exif.date ?? new Date(0);
      return dateB.getTime() - dateA.getTime();
    });

    tagPages.push({
      tag,
      slug,
      photos: sorted,
    });
  }

  // Sort tag pages alphabetically
  tagPages.sort((a, b) => a.tag.localeCompare(b.tag));

  return tagPages;
}
