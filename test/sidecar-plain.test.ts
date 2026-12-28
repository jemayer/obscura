import { describe, expect, it } from 'vitest';
import {
  plainMenuOptions,
  locationOptions,
  savePhoto,
  filterOptions,
  plainOrder,
} from '../src/sidecar-plain.js';
import {
  createSession,
  saveEdits,
  setPending,
} from '../src/sidecar-session.js';
import { buildPool } from '../src/suggestions.js';
import { slugifyLocation } from '../src/slugs.js';
import type { SidecarEditTarget } from '../src/sidecar-edit.js';

const t = (name: string, title = ''): SidecarEditTarget => ({
  photoPath: `/p/${name}.jpg`,
  sidecarPath: `/p/${name}.yaml`,
  gallerySlug: 'g',
  filename: `${name}.jpg`,
  currentValues: { title, location: '', caption: '', tags: ['street'] },
});

const SESSION = createSession([t('a', 'Alpha'), t('b'), t('c')]);
const ORDER = [0, 1, 2];
const values = (cursor: number, state = SESSION): string[] =>
  plainMenuOptions(state, ORDER, cursor).map((o) => o.value);

describe('plainMenuOptions', () => {
  it('has no "previous" on the first photo', () => {
    expect(values(0)).not.toContain('previous');
    expect(values(0)).toContain('next');
  });

  it('has no "next" on the last photo', () => {
    expect(values(2)).not.toContain('next');
    expect(values(2)).toContain('previous');
  });

  it('offers undo only when there is something to undo', async () => {
    expect(values(1)).not.toContain('undo');
    const saved = await saveEdits(
      setPending(SESSION, 0, { caption: 'x' }),
      0,
      () => Promise.resolve(),
    );
    expect(values(1, saved)).toContain('undo');
  });

  it('offers to hide a listed photo and to show a hidden one', () => {
    const entry = (state: typeof SESSION) =>
      plainMenuOptions(state, ORDER, 0).find((o) => o.value === 'listed');
    expect(entry(SESSION)).toEqual({
      value: 'listed',
      label: 'Hide photo',
      hint: 'listed',
    });
    expect(entry(setPending(SESSION, 0, { listed: false }))).toEqual({
      value: 'listed',
      label: 'Show photo',
      hint: 'hidden',
    });
  });

  it('shows current values as hints', () => {
    const options = plainMenuOptions(SESSION, ORDER, 0);
    expect(options.find((o) => o.value === 'title')?.hint).toBe('Alpha');
    expect(options.find((o) => o.value === 'location')?.hint).toBe('—');
    expect(options.find((o) => o.value === 'tags')?.hint).toBe('street');
  });

  it('always offers the fields, jump and quit', () => {
    for (const v of [
      'title',
      'location',
      'caption',
      'tags',
      'license',
      'jump',
      'quit',
    ]) {
      expect(values(1)).toContain(v);
    }
  });
});

describe('locationOptions', () => {
  const pool = buildPool(
    ['Hamburg, Germany', 'Hamburg, Germany', 'Berlin'],
    slugifyLocation,
  );

  it('offers the typed text first, then matching locations', () => {
    expect(locationOptions(pool, 'Lüb').map((o) => o.value)).toEqual(['Lüb']);
    expect(locationOptions(pool, 'ham').map((o) => o.label)).toEqual([
      'Use “ham”',
      'Hamburg, Germany (2)',
    ]);
  });

  it('does not repeat an existing value as "Use …", and offers clearing when empty', () => {
    expect(locationOptions(pool, 'Berlin').map((o) => o.value)).toEqual([
      'Berlin',
    ]);
    expect(locationOptions(pool, '').map((o) => o.label)[0]).toBe(
      '(no location)',
    );
  });
});

describe('savePhoto', () => {
  it('saves and reports success', async () => {
    const result = await savePhoto(SESSION, 1, { title: 'Beta' }, () =>
      Promise.resolve(),
    );
    expect(result.failure).toBeUndefined();
    expect(result.state.undo).toHaveLength(1);
  });

  it('keeps going when the sidecar cannot be written', async () => {
    const result = await savePhoto(SESSION, 1, { title: 'Beta' }, () =>
      Promise.reject(new Error('bad yaml')),
    );
    expect(result.failure).toEqual({ filename: 'b.jpg', message: 'bad yaml' });
    expect(result.state.undo).toHaveLength(0);
    expect(result.state.pending.size).toBe(0);
  });
});

describe('filterOptions', () => {
  it('offers every filter with its count, incomplete second', () => {
    expect(filterOptions(SESSION).map((o) => o.label)).toEqual([
      'All photos (3)',
      'Incomplete (3)',
      'Missing title (2)',
      'Missing location (3)',
      'Missing caption (3)',
      'Missing tags (0)',
      'Hidden photos (0)',
    ]);
  });
});

describe('plainOrder', () => {
  it('lists the filtered photos in the chosen order', () => {
    const state = createSession([t('c', 'Gamma'), t('a'), t('b', 'Alpha')]);
    expect(plainOrder(state, 'all', 'name')).toEqual([1, 2, 0]);
    expect(plainOrder(state, 'title', 'name')).toEqual([1]);
    expect(plainOrder(state, 'all', 'title')).toEqual([2, 0, 1]);
  });
});
