import { describe, expect, it } from 'vitest';
import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import {
  galleryQuestionOptions,
  toggleQuestionOptions,
  plainMenuOptions,
  suggestionOptions,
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
import type { GalleryEntry } from '../src/types.js';
import { createGalleryToggle, type GalleryToggle } from '../src/config-edit.js';
import {
  isDefaultGalleryConfig,
  loadGalleryConfig,
  loadSiteConfigWithNotices,
} from '../src/config.js';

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

  it('says where an empty photographer comes from (obscura-umji)', () => {
    const hint = (state: typeof SESSION, defaultPhotographer?: string) =>
      plainMenuOptions(state, ORDER, 0, defaultPhotographer).find(
        (o) => o.value === 'photographer',
      )?.hint;
    expect(hint(SESSION, 'Jane')).toBe('from EXIF, or site default (Jane)');
    expect(hint(SESSION)).toBe('from EXIF, if any');
    expect(hint(setPending(SESSION, 0, { photographer: 'Kim' }), 'Jane')).toBe(
      'Kim',
    );
  });

  it('says which field it cannot read', () => {
    const odd = t('odd');
    const state = createSession([
      {
        ...odd,
        currentValues: {
          ...odd.currentValues,
          unreadable: [{ field: 'tags', value: 'Berlin: Mitte' }],
        },
      },
    ]);
    const options = plainMenuOptions(state, [0], 0);
    expect(options.find((o) => o.value === 'tags')?.hint).toBe(
      "street · can't be read, fix it in the file",
    );
  });

  it('always offers the fields, jump and quit', () => {
    for (const v of [
      'title',
      'location',
      'caption',
      'tags',
      'photographer',
      'license',
      'jump',
      'quit',
    ]) {
      expect(values(1)).toContain(v);
    }
  });
});

describe('suggestionOptions', () => {
  const pool = buildPool(
    ['Hamburg, Germany', 'Hamburg, Germany', 'Berlin'],
    slugifyLocation,
  );

  it('offers the typed text first, then matching locations', () => {
    expect(
      suggestionOptions(pool, 'Lüb', slugifyLocation, '(no location)').map(
        (o) => o.value,
      ),
    ).toEqual(['Lüb']);
    expect(
      suggestionOptions(pool, 'ham', slugifyLocation, '(no location)').map(
        (o) => o.label,
      ),
    ).toEqual(['Use “ham”', 'Hamburg, Germany (2)']);
  });

  it('does not repeat an existing value as "Use …", and offers clearing when empty', () => {
    expect(
      suggestionOptions(pool, 'Berlin', slugifyLocation, '(no location)').map(
        (o) => o.value,
      ),
    ).toEqual(['Berlin']);
    expect(
      suggestionOptions(pool, '', slugifyLocation, '(no location)').map(
        (o) => o.label,
      )[0],
    ).toBe('(no location)');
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

describe('gallery questions (obscura-qtes)', () => {
  const GALLERIES: GalleryEntry[] = [
    { slug: 'street', title: 'Street', listed: true },
    { slug: 'post-assets', title: 'Post Assets', listed: false },
  ];
  const COUNTS = new Map([
    ['street', 48],
    ['post-assets', 7],
  ]);
  const toggle = (blocked?: string): GalleryToggle => ({
    blocked,
    setListed: () =>
      Promise.resolve({ backedUp: false, oldBackupsLeft: false }),
  });

  it('marks unlisted galleries in the hint', () => {
    const options = galleryQuestionOptions(GALLERIES, COUNTS, 55, undefined);
    expect(options.find((o) => o.value === 'street')?.hint).toBe('48 photos');
    expect(options.find((o) => o.value === 'post-assets')?.hint).toBe(
      '⊘ unlisted · 7 photos',
    );
    expect(options.at(-1)).toEqual({
      value: '*',
      label: 'All galleries',
      hint: '55 photos',
    });
  });

  it('offers the toggle last, marked when it may not be used', () => {
    expect(
      galleryQuestionOptions(GALLERIES, COUNTS, 55, toggle()).at(-1),
    ).toEqual({ value: '#toggle', label: 'Hide or show a gallery…' });
    expect(
      galleryQuestionOptions(GALLERIES, COUNTS, 55, toggle('off')).at(-1),
    ).toEqual({
      value: '#toggle',
      label: 'Hide or show a gallery…',
      hint: 'not available',
    });
    expect(
      galleryQuestionOptions(GALLERIES, COUNTS, 55, undefined).map(
        (o) => o.value,
      ),
    ).not.toContain('#toggle');
  });

  it('says listed or unlisted in the toggle question', () => {
    expect(toggleQuestionOptions(GALLERIES, COUNTS)).toEqual([
      { value: 'street', label: 'Street', hint: 'listed · 48 photos' },
      {
        value: 'post-assets',
        label: 'Post Assets',
        hint: 'unlisted · 7 photos',
      },
    ]);
  });
});

describe('createGalleryToggle on a copy of the example site', () => {
  it('unlists post-assets in galleries.yaml and backs it up', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'obscura-plain-toggle-'));
    try {
      await cp(
        resolve(import.meta.dirname, '..', 'examples', 'default-site', 'site'),
        resolve(dir, 'site'),
        { recursive: true },
      );
      const config = await loadGalleryConfig(dir);
      const site = await loadSiteConfigWithNotices(dir);
      const t = createGalleryToggle({
        projectDir: dir,
        setting: site.configEdits,
        hasGalleryList: !isDefaultGalleryConfig(config),
      });
      expect(t.blocked).toBeUndefined();
      const before = config.galleries.find((g) => g.slug === 'post-assets');
      expect(before).toBeDefined();
      await t.setListed('post-assets', !(before?.listed ?? true));
      const after = (await loadGalleryConfig(dir)).galleries.find(
        (g) => g.slug === 'post-assets',
      );
      expect(after?.listed).toBe(!(before?.listed ?? true));
      expect(
        await readdir(resolve(dir, 'site', 'config', '.backups')),
      ).toHaveLength(1);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
