import { formatReadable } from './dates.js';
import { bareSlug } from './slugs.js';
import type { Photo } from './types.js';

/**
 * The image description (`alt`) of a photo, as plain text: not escaped.
 *
 * A real title stands alone. "Untitled", which every new sidecar gets, says
 * nothing about the photo, so place and date follow it; without a title they
 * stand alone. The file name is the last resort.
 */
export function photoAlt(photo: Photo): string {
  const { title, location, date } = photo.metadata;
  const placeAndDate = [location, date ? formatReadable(date) : '']
    .filter(Boolean)
    .join(', ')
    // A full stop at the end, but no second one: "Washington, D.C."
    .replace(/[^.!?…]$/u, '$&.');

  if (!title) return placeAndDate || bareSlug(photo.slug);
  if (title.toLowerCase() !== 'untitled' || !placeAndDate) return title;
  return `${title}. ${placeAndDate}`;
}
