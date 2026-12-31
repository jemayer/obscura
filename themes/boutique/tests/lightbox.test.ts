/**
 * Boutique's lightbox: the text and the space the photo leaves for it are
 * pure functions the script exposes as `window.BQLightbox`, so they can be
 * checked without a browser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import * as cheerio from 'cheerio';

type Mode = 'full' | 'short' | 'panel';

interface Viewport {
  readonly x: number;
  readonly y: number;
}

interface Padding {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

interface Lightbox {
  readonly textMode: (viewport: Viewport) => Mode;
  readonly photoPadding: (
    viewport: Viewport,
    measure: (mode: Mode) => number,
  ) => Padding;
  readonly caption: (
    data: Readonly<Record<string, string>>,
    displayFields: readonly string[],
  ) => string;
  readonly announcement: (
    data: Readonly<Record<string, string>>,
    position: number,
    count: number,
  ) => string;
}

const ASSETS = resolve(import.meta.dirname, '..', 'assets');

function loadLightbox(): Lightbox {
  const sandbox: {
    window: { BQLightbox?: Lightbox };
    document: { readyState: string; querySelectorAll: () => never[] };
  } = {
    window: {},
    // no gallery on the page: the script exposes its helpers and stops
    document: { readyState: 'complete', querySelectorAll: () => [] },
  };
  runInNewContext(
    readFileSync(resolve(ASSETS, 'js', 'lightbox.js'), 'utf-8'),
    sandbox,
  );
  if (!sandbox.window.BQLightbox) throw new Error('BQLightbox not exposed');
  return sandbox.window.BQLightbox;
}

const { textMode, photoPadding, caption, announcement } = loadLightbox();

const ALL = [
  'date',
  'camera',
  'lens',
  'settings',
  'location',
  'tags',
  'photographer',
  'license',
];

const photo = {
  title: 'Spiral',
  caption: 'A parking garage from below',
  location: 'Hamburg, Germany',
  camera: 'RICOH GR III',
  lens: 'GR LENS 18.3mm F2.8',
  settings: '18.3mm · f/5.6',
  date: '17 April 2021',
  photographer: 'Jens Mayer',
  license: 'CC-BY-4.0',
  tags: 'monochrome',
  permalink: '/photography/sample/spiral/',
};

/** The labels of each list, in order. */
function lists(html: string): string[][] {
  const $ = cheerio.load(html);
  return $('dl')
    .toArray()
    .map((dl) =>
      $(dl)
        .find('dt')
        .toArray()
        .map((dt) => $(dt).text()),
    );
}

describe('the text of the lightbox', () => {
  it('sorts the data into a list for the photo and one for the gear', () => {
    expect(lists(caption(photo, ALL))).toEqual([
      ['Photographer', 'Date', 'Location', 'License'],
      ['Camera', 'Lens', 'Settings'],
    ]);
  });

  it('starts with title and caption, and ends with a button', () => {
    const $ = cheerio.load(caption(photo, ALL));
    expect($('.pswp-caption__title').text()).toBe('Spiral');
    expect($('.pswp-caption__text').text()).toBe('A parking garage from below');
    const link = $('a.btn.pswp-caption__link');
    expect(link.text()).toBe('Open photo page');
    expect(link.attr('href')).toBe('/photography/sample/spiral/');
  });

  it('never shows tags, even if lightbox_display_fields lists them', () => {
    expect(caption(photo, ALL)).not.toContain('monochrome');
  });

  it('follows lightbox_display_fields and leaves out empty lists', () => {
    expect(lists(caption(photo, ['date']))).toEqual([['Date']]);
    expect(lists(caption(photo, ['lens']))).toEqual([['Lens']]);
    expect(caption(photo, [])).not.toContain('pswp-caption__data');
  });

  it('leaves out what a photo does not have', () => {
    expect(caption({}, ALL)).toBe('');
    expect(caption({ title: 'Spiral' }, ALL)).toBe(
      '<p class="pswp-caption__title">Spiral</p>',
    );
  });

  it('links a Creative Commons license, but no other', () => {
    const cc = cheerio.load(caption(photo, ALL));
    expect(cc('dd a').text()).toBe('CC BY 4.0');
    expect(cc('dd a').attr('href')).toBe(
      'https://creativecommons.org/licenses/by/4.0/',
    );
    const reserved = cheerio.load(
      caption({ license: 'all-rights-reserved' }, ALL),
    );
    expect(reserved('dd').text()).toBe('© All Rights Reserved');
    expect(reserved('dd a')).toHaveLength(0);
  });

  it('escapes what it prints, attributes included', () => {
    const html = caption(
      { title: '<b>Öl & "Kiez"</b>', lens: '<i>', permalink: '/a"b/' },
      ALL,
    );
    expect(html).toContain('&lt;b&gt;Öl &amp; &quot;Kiez&quot;&lt;/b&gt;');
    expect(html).toContain('<dd>&lt;i&gt;</dd>');
    expect(html).toContain('href="/a&quot;b/"');
  });
});

describe('the place of the text', () => {
  it.each<[string, number, number, Mode]>([
    ['a desktop window', 1440, 900, 'full'],
    ['a tablet', 800, 1000, 'full'],
    ['a low window', 1280, 650, 'short'],
    ['a phone', 390, 844, 'short'],
    ['a phone held sideways', 844, 390, 'panel'],
    ['a small phone held sideways', 568, 320, 'short'],
  ])('on %s (%i × %i) is "%s"', (_name, x, y, mode) => {
    expect(textMode({ x, y })).toBe(mode);
  });

  it('has a style for every mode, and hides caption and gear in the short one', () => {
    const css = readFileSync(resolve(ASSETS, 'css', 'lightbox.css'), 'utf-8');
    for (const mode of ['full', 'short', 'panel']) {
      expect(css).toContain(`.pswp--${mode} `);
    }
    expect(css).toMatch(
      /\.pswp--short :is\(\.pswp-caption__text, \.pswp-caption__gear\) \{\s*display: none;/u,
    );
  });
});

describe('the space around the photo', () => {
  it('is as high as the text below it, however long that is', () => {
    const asked: Mode[] = [];
    const bottom = (x: number, y: number, height: number): number =>
      photoPadding({ x, y }, (mode) => {
        asked.push(mode);
        return height;
      }).bottom;
    expect(bottom(1440, 900, 212)).toBeGreaterThanOrEqual(212);
    expect(bottom(1440, 900, 324)).toBeGreaterThanOrEqual(324);
    expect(bottom(390, 844, 151)).toBeGreaterThanOrEqual(151);
    expect(asked).toEqual(['full', 'full', 'short']);
  });

  it('keeps the arrows off the photo on wide windows, and uses the full width of a phone', () => {
    const wide = photoPadding({ x: 1440, y: 900 }, () => 200);
    expect([wide.left, wide.right]).toEqual([76, 76]);
    const phone = photoPadding({ x: 390, y: 844 }, () => 150);
    expect([phone.left, phone.right]).toEqual([0, 0]);
  });

  it('leaves room for the panel on a phone held sideways', () => {
    const padding = photoPadding({ x: 844, y: 390 }, () => {
      throw new Error('the panel has its own width, nothing to measure');
    });
    expect(padding.right).toBeGreaterThanOrEqual(240);
    expect(padding.bottom).toBeLessThan(20);
  });
});

describe('what a screen reader says for the next photo', () => {
  it('names position and photo', () => {
    expect(announcement({ title: 'Rain', alt: 'Rain. Berlin.' }, 2, 9)).toBe(
      'Photo 2 of 9: Rain. Berlin.',
    );
    expect(announcement({ title: 'Rain', alt: '' }, 2, 9)).toBe(
      'Photo 2 of 9: Rain',
    );
    expect(announcement({}, 2, 9)).toBe('Photo 2 of 9');
  });
});
