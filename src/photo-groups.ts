import type { Gallery, Photo } from './types.js';

/** A photo together with the gallery it belongs to. */
export interface PhotoInGallery {
  readonly photo: Photo;
  readonly gallery: Gallery;
}

/** Newest first: the metadata date, then the EXIF date; undated photos last. */
export function byDateDesc(a: PhotoInGallery, b: PhotoInGallery): number {
  const date = ({ photo }: PhotoInGallery): number =>
    (photo.metadata.date ?? photo.exif.date ?? new Date(0)).getTime();
  return date(b) - date(a);
}

/** Photos that share a key (a tag, a location), under one slug. */
export interface PhotoGroup {
  /** The first spelling seen, lowercased. */
  readonly name: string;
  readonly slug: string;
  /** Newest first. */
  readonly photos: readonly PhotoInGallery[];
}

/**
 * Group photos by the slug of their keys, so spellings that share a URL share
 * one group. A photo is listed once per group, even when two of its keys
 * share a slug. Empty keys are skipped. Groups are sorted by name.
 */
export function groupPhotos(
  galleries: readonly Gallery[],
  keysOf: (photo: Photo) => readonly string[],
  slugify: (key: string) => string,
): readonly PhotoGroup[] {
  const groups = new Map<string, { name: string; photos: PhotoInGallery[] }>();
  for (const gallery of galleries) {
    for (const photo of gallery.photos) {
      const seen = new Set<string>();
      for (const key of keysOf(photo)) {
        if (key === '') continue;
        const slug = slugify(key);
        if (seen.has(slug)) continue;
        seen.add(slug);
        let group = groups.get(slug);
        if (!group) {
          group = { name: key.toLowerCase(), photos: [] };
          groups.set(slug, group);
        }
        group.photos.push({ photo, gallery });
      }
    }
  }
  return [...groups]
    .map(([slug, { name, photos }]) => ({
      name,
      slug,
      photos: photos.sort(byDateDesc),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
