import { describe, it, expect } from 'vitest';
import {
  decodeUrlSegment,
  encodeUrlPath,
  findSlugCollisions,
  slugCollisionWarning,
  namespacedSlug,
  slugify,
  slugifyFilename,
  SlugIndex,
} from '../src/slugs.js';
import { renderMessage } from '../src/messages.js';

describe('slugifyFilename', () => {
  it('lowercases and strips extension', () => {
    expect(slugifyFilename('Berlin_Sunset.jpg')).toBe('berlin-sunset');
  });

  it('replaces spaces and underscores with hyphens', () => {
    expect(slugifyFilename('my photo_name.png')).toBe('my-photo-name');
  });

  it('strips special characters and keeps accented letters (ADR-019)', () => {
    expect(slugifyFilename('café & crème (2024).webp')).toBe('cafe-creme-2024');
  });

  it('collapses multiple hyphens', () => {
    expect(slugifyFilename('foo---bar.jpg')).toBe('foo-bar');
  });

  it('strips leading and trailing hyphens', () => {
    expect(slugifyFilename('-hello-.jpg')).toBe('hello');
  });

  it('handles filename without extension', () => {
    expect(slugifyFilename('simple')).toBe('simple');
  });

  it('handles path with directories', () => {
    expect(slugifyFilename('/photos/gallery/IMG_1234.CR2')).toBe('img-1234');
  });
});

describe('namespacedSlug', () => {
  it('combines gallery slug and filename slug', () => {
    expect(namespacedSlug('mono', 'Rain_Drop.jpg')).toBe('mono/rain-drop');
  });
});

describe('SlugIndex', () => {
  it('registers and resolves full namespaced slugs', () => {
    const index = new SlugIndex();
    index.register('mono', 'rain.jpg', '/photos/mono/rain.jpg');
    expect(index.resolve('mono/rain')).toBe('mono/rain');
  });

  it('resolves bare slugs when unambiguous', () => {
    const index = new SlugIndex();
    index.register('mono', 'rain.jpg', '/photos/mono/rain.jpg');
    expect(index.resolve('rain')).toBe('mono/rain');
  });

  it('throws on non-existent full slug', () => {
    const index = new SlugIndex();
    expect(() => index.resolve('mono/nope')).toThrow(
      'Photo not found: "mono/nope"',
    );
  });

  it('throws on non-existent bare slug', () => {
    const index = new SlugIndex();
    expect(() => index.resolve('nope')).toThrow('Photo not found: "nope"');
  });

  it('throws on ambiguous bare slug', () => {
    const index = new SlugIndex();
    index.register('mono', 'sunset.jpg', '/photos/mono/sunset.jpg');
    index.register('color', 'sunset.jpg', '/photos/color/sunset.jpg');
    expect(() => index.resolve('sunset')).toThrow(
      'Ambiguous photo slug "sunset"',
    );
  });

  it('throws on duplicate full slug', () => {
    const index = new SlugIndex();
    index.register('mono', 'rain.jpg', '/photos/mono/rain.jpg');
    expect(() =>
      index.register('mono', 'rain.jpg', '/photos/mono/rain2.jpg'),
    ).toThrow('Duplicate photo slug "mono/rain"');
  });

  it('tracks size correctly', () => {
    const index = new SlugIndex();
    expect(index.size).toBe(0);
    index.register('mono', 'a.jpg', '/a.jpg');
    index.register('mono', 'b.jpg', '/b.jpg');
    expect(index.size).toBe(2);
  });

  it('has() returns correct results', () => {
    const index = new SlugIndex();
    index.register('mono', 'rain.jpg', '/photos/mono/rain.jpg');
    expect(index.has('mono/rain')).toBe(true);
    expect(index.has('mono/nope')).toBe(false);
  });
});

describe('slugify (ADR-019)', () => {
  it.each([
    // German rules: ä → ae, ö → oe, ü → ue, ß → ss, upper case too
    ['Köln', 'koeln'],
    ['KÖLN Dom', 'koeln-dom'],
    ['Straße', 'strasse'],
    ['GROẞE Freiheit', 'grosse-freiheit'],
    ['Müller-Lüdenscheid', 'mueller-luedenscheid'],
    ['Äpfel & Öl', 'aepfel-oel'],
    // Other Latin accents are dropped
    ['Crème Brûlée', 'creme-brulee'],
    ['Señor', 'senor'],
    ['naïve café', 'naive-cafe'],
    ['İstanbul', 'istanbul'],
    // Latin letters that don't decompose
    ['Ærøskøbing', 'aeroskobing'],
    ['Łódź', 'lodz'],
    ['Øresund', 'oresund'],
    // Non-Latin scripts stay as they are, marks included (が, हि)
    ['東京', '東京'],
    ['がっこう', 'がっこう'],
    ['हिन्दी', 'हिन्दी'],
    ['Москва', 'москва'],
    // Unchanged ASCII behaviour
    ['IMG_1234', 'img-1234'],
    ['black & white', 'black-white'],
    ['  spaced   out  ', 'spaced-out'],
  ])('%s → %s', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it('never returns an empty slug: falls back to a short stable hash', () => {
    const slug = slugify('📷');
    expect(slug).toMatch(/^[0-9a-f]{8}$/u);
    expect(slugify('📷')).toBe(slug);
    expect(slugify('🌄')).not.toBe(slug);
  });
});

describe('SlugIndex — outdated slugs (ADR-019)', () => {
  function makeIndex(): SlugIndex {
    const index = new SlugIndex();
    index.register('city', 'Köln Dom.jpg', '/p/city/Köln Dom.jpg');
    index.register('city', 'Straße.jpg', '/p/city/Straße.jpg');
    return index;
  }

  it('registers photos under their new slug', () => {
    const index = makeIndex();
    expect(index.resolve('city/koeln-dom')).toBe('city/koeln-dom');
    expect(index.resolve('strasse')).toBe('city/strasse');
    expect(index.outdatedSlugWarnings()).toEqual([]);
  });

  it('still resolves the old slug, full or bare, and warns once per slug', () => {
    const index = makeIndex();
    expect(index.resolve('city/kln-dom')).toBe('city/koeln-dom');
    expect(index.resolve('city/kln-dom')).toBe('city/koeln-dom');
    expect(index.resolve('strae')).toBe('city/strasse');

    const warnings = index.outdatedSlugWarnings().map(renderMessage);
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain('"city/kln-dom" is outdated');
    expect(warnings[0]).toContain('use "city/koeln-dom"');
    expect(warnings[1]).toContain('"strae" is outdated');
  });

  it('writes the outdated-slug warning as ⚠ plus an indented second line', () => {
    const index = makeIndex();
    index.resolve('strae');
    expect(index.outdatedSlugWarnings().map(renderMessage)).toEqual([
      '⚠ Photo slug "strae" is outdated — use "city/strasse" instead.\n' +
        '  Slugs now keep umlauts and accents (Köln → koeln); the old slug still works for now but will be removed in a future version.',
    ]);
  });

  it('prefers a real photo over an alias with the same slug', () => {
    const index = new SlugIndex();
    index.register('g', 'Müller.jpg', '/p/g/Müller.jpg'); // old slug "mller"
    index.register('g', 'Mller.jpg', '/p/g/Mller.jpg'); // real slug "mller"
    expect(index.resolve('g/mller')).toBe('g/mller');
    expect(index.outdatedSlugWarnings()).toEqual([]);
  });

  it('rejects an outdated bare slug that is ambiguous across galleries', () => {
    const index = new SlugIndex();
    index.register('a', 'Köln.jpg', '/p/a/Köln.jpg');
    index.register('b', 'Köln.jpg', '/p/b/Köln.jpg');
    expect(() => index.resolve('kln')).toThrow('Ambiguous photo slug "kln"');
  });

  it('still throws for slugs that never existed', () => {
    expect(() => makeIndex().resolve('city/nope')).toThrow('Photo not found');
    expect(() => makeIndex().resolve('nope')).toThrow('Photo not found');
  });

  it('fails the build when two files transliterate to the same slug', () => {
    const index = new SlugIndex();
    index.register('g', 'Köln.jpg', '/p/g/Köln.jpg');
    expect(() => index.register('g', 'Koeln.jpg', '/p/g/Koeln.jpg')).toThrow(
      'Duplicate photo slug "g/koeln"',
    );
  });
});

describe('slugCollisionWarning', () => {
  it('names the spellings, then says what to do on an indented line', () => {
    expect(
      renderMessage(
        slugCollisionWarning('Tags', ['Black & White', 'black-white']),
      ),
    ).toBe(
      '⚠ Tags "Black & White" and "black-white" have the same URL and are shown on one page.\n' +
        '  Use one spelling if they are meant to be the same; otherwise rename one.',
    );
  });
});

describe('findSlugCollisions', () => {
  it('reports differently spelled values that share a slug', () => {
    expect(
      findSlugCollisions(['black & white', 'Black-White', 'street', 'Köln']),
    ).toEqual([['black & white', 'black-white']]);
  });

  it('ignores differences in letter case alone', () => {
    expect(findSlugCollisions(['Berlin', 'berlin', 'BERLIN'])).toEqual([]);
  });

  it('reports an umlaut and its transliteration as one page', () => {
    expect(findSlugCollisions(['Köln', 'Koeln'])).toEqual([['koeln', 'köln']]);
  });
});

describe('URL path encoding', () => {
  it('percent-encodes non-ASCII and spaces, leaving the rest alone', () => {
    expect(encodeUrlPath('/tags/東京/')).toBe('/tags/%E6%9D%B1%E4%BA%AC/');
    expect(encodeUrlPath('https://x.example/a b/?q=1&r=%20')).toBe(
      'https://x.example/a%20b/?q=1&r=%20',
    );
    expect(encodeUrlPath('/photography/city/koeln-dom/')).toBe(
      '/photography/city/koeln-dom/',
    );
  });

  it('decodes a path segment and tolerates malformed input', () => {
    expect(decodeUrlSegment('%E6%9D%B1%E4%BA%AC')).toBe('東京');
    expect(decodeUrlSegment('100%')).toBe('100%');
  });
});

describe('SlugIndex — file names in references (obscura-zvsy)', () => {
  function makeIndex(): SlugIndex {
    const index = new SlugIndex();
    index.register('usa', 'L1005554.jpg', '/p/usa/L1005554.jpg');
    index.register('usa', 'LIMG_8634.jpg', '/p/usa/LIMG_8634.jpg');
    index.register('city', 'Köln Dom.jpg', '/p/city/Köln Dom.jpg');
    index.register('a', 'IMG_0001.jpg', '/p/a/IMG_0001.jpg');
    index.register('b', 'IMG_0001.jpg', '/p/b/IMG_0001.jpg');
    index.register('g', 'v1.2 draft.jpg', '/p/g/v1.2 draft.jpg');
    return index;
  }

  it('accepts upper case', () => {
    expect(makeIndex().resolve('usa/L1005554')).toBe('usa/l1005554');
  });

  it('accepts underscores and a photo extension in any case', () => {
    const index = makeIndex();
    expect(index.resolve('usa/LIMG_8634')).toBe('usa/limg-8634');
    expect(index.resolve('usa/LIMG_8634.jpg')).toBe('usa/limg-8634');
    expect(index.resolve('usa/LIMG_8634.JPG')).toBe('usa/limg-8634');
  });

  it('accepts a bare file name', () => {
    expect(makeIndex().resolve('LIMG_8634')).toBe('usa/limg-8634');
  });

  it('applies the slug rules to umlauts and other dots', () => {
    const index = makeIndex();
    expect(index.resolve('Köln Dom.jpg')).toBe('city/koeln-dom');
    expect(index.resolve('g/v1.2 draft')).toBe('g/v12-draft');
  });

  it('still fails for a missing photo, quoting what was written', () => {
    expect(() => makeIndex().resolve('IMG_9999')).toThrow(
      'Photo not found: "IMG_9999"',
    );
  });

  it('still fails for a file name in two galleries', () => {
    expect(() => makeIndex().resolve('IMG_0001')).toThrow(
      /Ambiguous photo slug "IMG_0001".*a\/img-0001, b\/img-0001/u,
    );
  });

  it('keeps resolving outdated slugs with their warning', () => {
    const index = makeIndex();
    expect(index.resolve('city/kln-dom')).toBe('city/koeln-dom');
    expect(renderMessage(index.outdatedSlugWarnings()[0]!)).toContain(
      '"city/kln-dom"',
    );
  });
});
