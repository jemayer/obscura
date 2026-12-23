import { describe, expect, it } from 'vitest';
import {
  SIDECAR_SORTS,
  SORT_LABELS,
  sortTargets,
} from '../src/sidecar-sort.js';
import type { SidecarEditTarget } from '../src/sidecar-edit.js';

const t = (
  filename: string,
  values: { title?: string; date?: string } = {},
  gallery = 'land',
): SidecarEditTarget => ({
  photoPath: `/p/${filename}`,
  sidecarPath: `/p/${filename}.yaml`,
  gallerySlug: gallery,
  filename,
  currentValues: {
    title: values.title ?? '',
    location: '',
    caption: '',
    tags: [],
    ...(values.date !== undefined ? { date: new Date(values.date) } : {}),
  },
});

const names = (
  targets: readonly SidecarEditTarget[],
  sort: (typeof SIDECAR_SORTS)[number],
): string[] =>
  sortTargets(targets, [...targets.keys()], sort).map(
    (i) => targets[i]?.filename ?? '',
  );

const PHOTOS = [
  t('c.jpg', { title: 'beach', date: '2026-05-01' }),
  t('a.jpg', { date: '2026-07-01' }),
  t('b.jpg', { title: 'Alley', date: '2025-01-01' }),
  t('d.jpg', { title: 'Zebra' }),
];

describe('sorting the photo list', () => {
  it('s steps through file name, newest, oldest and title', () => {
    expect(SIDECAR_SORTS).toEqual(['name', 'newest', 'oldest', 'title']);
    expect(SORT_LABELS.newest).toBe('newest first');
  });

  it('by file name, as before', () => {
    expect(names(PHOTOS, 'name')).toEqual(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg']);
  });

  it('by date, newest or oldest first, photos without a date last', () => {
    expect(names(PHOTOS, 'newest')).toEqual([
      'a.jpg',
      'c.jpg',
      'b.jpg',
      'd.jpg',
    ]);
    expect(names(PHOTOS, 'oldest')).toEqual([
      'b.jpg',
      'c.jpg',
      'a.jpg',
      'd.jpg',
    ]);
  });

  it('by title, ignoring case, untitled photos last by file name', () => {
    expect(names(PHOTOS, 'title')).toEqual([
      'b.jpg',
      'c.jpg',
      'd.jpg',
      'a.jpg',
    ]);
  });

  it('keeps the galleries together, in their order', () => {
    const photos = [
      t('z.jpg', {}, 'street'),
      t('b.jpg', {}, 'street'),
      t('a.jpg', {}, 'land'),
    ];
    expect(names(photos, 'name')).toEqual(['b.jpg', 'z.jpg', 'a.jpg']);
  });

  it('sorts only the photos it is given', () => {
    expect(
      sortTargets(PHOTOS, [0, 2], 'name').map((i) => PHOTOS[i]?.filename),
    ).toEqual(['b.jpg', 'c.jpg']);
  });
});
