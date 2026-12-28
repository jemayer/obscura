import { valueText, type Message } from './messages.js';

const LISTED_DETAIL = 'Write listed: true or listed: false, without quotes.';
import type { Gallery, Photo } from './types.js';

/**
 * A sidecar's `listed` that isn't true or false (obscura-cgf1). Only the
 * YAML boolean hides a photo, so a quoted "false" leaves it listed.
 */
export function listedValueWarning(
  sidecarPath: string,
  value: unknown,
): Message {
  return {
    kind: 'warning',
    text: `${sidecarPath}: listed "${valueText(value)}" counts as true.`,
    details: [LISTED_DETAIL],
  };
}

/** A gallery's `listed` in galleries.yaml that isn't true or false. */
export function galleryListedValueWarning(
  slug: string,
  value: unknown,
): Message {
  return {
    kind: 'warning',
    text: `site/config/galleries.yaml: listed "${valueText(value)}" in gallery "${slug}" counts as true.`,
    details: [LISTED_DETAIL],
  };
}

/**
 * Every photo of a gallery, hidden ones included: for what each photo needs
 * whether listed or not (images, its page, finding it by slug).
 */
export function everyPhoto(gallery: Gallery): readonly Photo[] {
  return [...gallery.photos, ...(gallery.hiddenPhotos ?? [])];
}
