import { describe, expect, it } from 'vitest';
import {
  FILTER_LABELS,
  SIDECAR_FILTERS,
  galleryCounts,
  isIncomplete,
  matchesFilter,
} from '../src/sidecar-filters.js';
import type { SidecarEditTarget } from '../src/sidecar-edit.js';

const values = (over: Partial<Record<string, unknown>> = {}) => ({
  title: 'T',
  location: 'L',
  caption: 'C',
  tags: ['t'],
  license: undefined,
  listed: true,
  ...over,
});

const target = (
  gallery: string,
  over: Partial<SidecarEditTarget['currentValues']> = {},
): SidecarEditTarget => ({
  photoPath: '/p.jpg',
  sidecarPath: `/${gallery}-${String(Math.random())}.yaml`,
  gallerySlug: gallery,
  filename: 'p.jpg',
  currentValues: {
    title: 'T',
    location: 'L',
    caption: 'C',
    tags: ['t'],
    ...over,
  },
});

describe('sidecar filters', () => {
  it('f goes from all photos to incomplete, then to each missing field', () => {
    expect(SIDECAR_FILTERS).toEqual([
      'all',
      'incomplete',
      'title',
      'location',
      'caption',
      'tags',
      'hidden',
    ]);
  });

  it('a photo is incomplete when any of the four fields is empty', () => {
    expect(isIncomplete(values())).toBe(false);
    expect(isIncomplete(values({ caption: '' }))).toBe(true);
    expect(isIncomplete(values({ tags: [] }))).toBe(true);
  });

  it('matches each filter', () => {
    const noTitle = values({ title: '' });
    expect(matchesFilter(noTitle, 'all')).toBe(true);
    expect(matchesFilter(noTitle, 'incomplete')).toBe(true);
    expect(matchesFilter(noTitle, 'title')).toBe(true);
    expect(matchesFilter(noTitle, 'caption')).toBe(false);
    expect(matchesFilter(values(), 'incomplete')).toBe(false);
    expect(matchesFilter(values({ tags: [] }), 'tags')).toBe(true);
  });

  it('hidden photos: only listed: false, labelled for the list', () => {
    expect(FILTER_LABELS.hidden).toBe('hidden photos');
    expect(matchesFilter(values({ listed: false }), 'hidden')).toBe(true);
    expect(matchesFilter(values(), 'hidden')).toBe(false);
  });

  it('counts photos and incomplete photos per gallery', () => {
    const counts = galleryCounts([
      target('street'),
      target('street', { title: '' }),
      target('street', { tags: [] }),
      target('land'),
    ]);
    expect(counts.get('street')).toEqual({
      photos: 3,
      incomplete: 2,
      hidden: 0,
    });
    expect(counts.get('land')).toEqual({ photos: 1, incomplete: 0, hidden: 0 });
  });

  it('counts hidden photos per gallery', () => {
    const counts = galleryCounts([
      target('street', { listed: false }),
      target('street'),
      target('street', { listed: false, title: '' }),
    ]);
    expect(counts.get('street')).toEqual({
      photos: 3,
      incomplete: 1,
      hidden: 2,
    });
  });
});
