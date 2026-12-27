/**
 * Where a field hands focus when it doesn't use a key itself: another field,
 * back to the list, or the same field on the previous/next photo.
 */
export type Navigate =
  'next' | 'previous' | 'exit' | 'previous-photo' | 'next-photo';

/** Width of the label column in front of every field. */
export const LABEL_WIDTH = 10;
