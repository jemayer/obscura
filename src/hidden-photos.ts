import type { Message } from './messages.js';
import type { Gallery, Photo } from './types.js';

/**
 * A sidecar's `listed` that isn't true or false (obscura-cgf1). Only the
 * YAML boolean hides a photo, so a quoted "false" leaves it listed.
 */
export function listedValueWarning(sidecarPath: string): Message {
  return {
    kind: 'warning',
    text: `${sidecarPath}: listed must be true or false, so the photo stays listed.`,
    details: ['Write listed: false, without quotes, to hide the photo.'],
  };
}

/** A gallery's `listed` in galleries.yaml that isn't true or false. */
export function galleryListedValueWarning(slug: string): Message {
  return {
    kind: 'warning',
    text: `site/config/galleries.yaml: listed must be true or false for gallery "${slug}", so it stays listed.`,
    details: ['Write listed: false, without quotes, to unlist the gallery.'],
  };
}

/**
 * Every photo of a gallery, hidden ones included: for what each photo needs
 * whether listed or not (images, its page, finding it by slug).
 */
export function everyPhoto(gallery: Gallery): readonly Photo[] {
  return [...gallery.photos, ...(gallery.hiddenPhotos ?? [])];
}
