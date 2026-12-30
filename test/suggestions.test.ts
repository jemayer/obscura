import { describe, expect, it } from 'vitest';
import {
  buildPool,
  canonicalSpelling,
  parseTagInput,
  poolsFromTargets,
  rankSuggestions,
  similarTo,
} from '../src/suggestions.js';
import { slugifyLocation, slugifyTag } from '../src/slugs.js';
import type { SidecarEditTarget } from '../src/sidecar-edit.js';

const repeat = (value: string, n: number): string[] =>
  Array.from({ length: n }, () => value);

const LOCATIONS = buildPool(
  [
    ...repeat('Hamburg, Germany', 184),
    ...repeat('Berlin, Germany', 9),
    'Germany',
    ...repeat('Augsburg', 2),
    'Köthen',
  ],
  slugifyLocation,
);

const values = (list: readonly { value: string }[]): string[] =>
  list.map((s) => s.value);

describe('buildPool', () => {
  it('groups by slug and prefers the most used spelling', () => {
    expect(buildPool(['berlin', 'Berlin', 'Berlin'], slugifyLocation)).toEqual([
      { value: 'Berlin', slug: 'berlin', count: 3 },
    ]);
  });

  it('breaks ties by the spelling seen first', () => {
    expect(buildPool(['berlin', 'Berlin'], slugifyLocation)[0]?.value).toBe(
      'berlin',
    );
  });
});

describe('rankSuggestions', () => {
  it('puts word-start matches first, ordered by count', () => {
    expect(values(rankSuggestions(LOCATIONS, 'ger', slugifyLocation))).toEqual([
      'Hamburg, Germany',
      'Berlin, Germany',
      'Germany',
    ]);
    expect(values(rankSuggestions(LOCATIONS, 'aug', slugifyLocation))).toEqual([
      'Augsburg',
    ]);
  });

  it('ranks substring matches after word-start matches', () => {
    const pool = buildPool(['Burgas', 'Hamburg', 'Hamburg'], slugifyLocation);
    expect(values(rankSuggestions(pool, 'burg', slugifyLocation))).toEqual([
      'Burgas',
      'Hamburg',
    ]);
  });

  it('ignores case and accents', () => {
    expect(values(rankSuggestions(LOCATIONS, 'KOTH', slugifyLocation))).toEqual(
      ['Köthen'],
    );
    expect(
      values(rankSuggestions(LOCATIONS, 'koeth', slugifyLocation)),
    ).toEqual(['Köthen']);
  });

  it('puts the previous value first for an empty query', () => {
    const ranked = rankSuggestions(LOCATIONS, '', slugifyLocation, {
      previous: 'Augsburg',
    });
    expect(values(ranked).slice(0, 2)).toEqual([
      'Augsburg',
      'Hamburg, Germany',
    ]);
  });

  it('leaves out excluded values, compared by slug', () => {
    const tags = buildPool(['street', 'streets', 'people'], slugifyTag);
    expect(
      values(rankSuggestions(tags, 'st', slugifyTag, { exclude: ['Street'] })),
    ).toEqual(['streets']);
  });

  it('returns at most five by default', () => {
    const pool = buildPool(
      ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'],
      slugifyTag,
    );
    expect(rankSuggestions(pool, 'a', slugifyTag)).toHaveLength(5);
  });
});

describe('canonicalSpelling', () => {
  it('returns the existing spelling for the same slug', () => {
    expect(
      canonicalSpelling(LOCATIONS, 'hamburg, germany', slugifyLocation),
    ).toBe('Hamburg, Germany');
  });

  it('keeps a new value as typed', () => {
    expect(
      canonicalSpelling(LOCATIONS, 'Lübeck, Germany', slugifyLocation),
    ).toBe('Lübeck, Germany');
  });
});

describe('similarTo', () => {
  const tags = buildPool(['street-photography'], slugifyTag);

  it('finds a value that differs only by hyphens', () => {
    expect(similarTo(tags, 'streetphotography', slugifyTag)?.value).toBe(
      'street-photography',
    );
  });

  it('says nothing for an identical slug', () => {
    expect(similarTo(tags, 'Street Photography', slugifyTag)).toBeUndefined();
  });
});

describe('parseTagInput', () => {
  it('lowercases, trims, drops empty pieces and merges duplicates by slug', () => {
    expect(parseTagInput(' Street,  street ,StreetPhotography,, ')).toEqual([
      'street',
      'streetphotography',
    ]);
  });
});

describe('poolsFromTargets', () => {
  it('collects tags and locations from all targets', () => {
    const t = (location: string, tags: string[]): SidecarEditTarget => ({
      photoPath: '/p.jpg',
      sidecarPath: '/p.yaml',
      gallerySlug: 'g',
      filename: 'p.jpg',
      currentValues: { title: '', location, caption: '', tags },
    });
    const pools = poolsFromTargets([
      t('Berlin', ['street']),
      t('', ['street', 'people']),
    ]);
    expect(pools.locations).toEqual([
      { value: 'Berlin', slug: 'berlin', count: 1 },
    ]);
    expect(values(pools.tags)).toEqual(['street', 'people']);
  });

  it('collects photographers, most used first (obscura-umji)', () => {
    const t = (photographer?: string): SidecarEditTarget => ({
      photoPath: '/p.jpg',
      sidecarPath: '/p.yaml',
      gallerySlug: 'g',
      filename: 'p.jpg',
      currentValues: {
        title: '',
        location: '',
        caption: '',
        tags: [],
        ...(photographer === undefined ? {} : { photographer }),
      },
    });
    const pools = poolsFromTargets([t('Kim Lee'), t(), t('Jane'), t('Jane')]);
    expect(values(pools.photographers)).toEqual(['Jane', 'Kim Lee']);
  });
});
