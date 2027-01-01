import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

/**
 * The Kiezkicker lightbox caption: built by a pure function the script
 * exposes as `window.KKLightbox.caption`, so it can be checked without a
 * browser. On phones the caption is the title and the link to the photo
 * page, nothing else. `window.KKLightbox.shorten` chooses the fields that fit.
 */

interface CaptionData {
  readonly title?: string;
  readonly location?: string;
  readonly camera?: string;
  readonly date?: string;
  readonly photographer?: string;
  readonly license?: string;
  readonly permalink?: string;
}

type Caption = (
  data: CaptionData,
  displayFields: readonly string[],
  isPhone: boolean,
) => string;

type Shorten = (
  displayFields: readonly string[],
  attempt: (fields: readonly string[]) => string | null,
) => string | null;

interface Helpers {
  readonly caption: Caption;
  readonly shorten: Shorten;
}

const SCRIPT = resolve(
  import.meta.dirname,
  '..',
  'assets',
  'js',
  'lightbox.js',
);

function loadHelpers(): Helpers {
  const sandbox: {
    window: { KKLightbox?: Helpers };
    document: { readyState: string; querySelectorAll: () => never[] };
  } = {
    window: {},
    // no gallery on the page: the script exposes its helpers and stops
    document: { readyState: 'complete', querySelectorAll: () => [] },
  };
  runInNewContext(readFileSync(SCRIPT, 'utf-8'), sandbox);
  const helpers = sandbox.window.KKLightbox;
  if (!helpers) throw new Error('KKLightbox not exposed');
  return helpers;
}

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

const photo: CaptionData = {
  title: 'Spiral',
  location: 'Hamburg, Germany',
  camera: 'Canon AE-1',
  date: '2021-06-06',
  photographer: 'Jens Mayer',
  license: 'CC-BY-4.0',
  permalink: '/photography/sample/spiral/',
};

describe('kiezkicker lightbox caption', () => {
  const { caption, shorten } = loadHelpers();

  it('leaves out the least important data until the caption fits', () => {
    const tried: string[] = [];
    const room =
      (max: number) =>
      (fields: readonly string[]): string | null => {
        tried.push(fields.join());
        return fields.length <= max ? fields.join() : null;
      };
    const fields = ['date', 'camera', 'location', 'license'];
    expect(shorten(fields, room(4))).toBe('date,camera,location,license');
    expect(shorten(fields, room(3))).toBe('date,location,license');
    expect(shorten(fields, room(1))).toBe('location');
    // the site's own list stays as it was, for the next photo
    expect(fields).toHaveLength(4);
    // a field the site doesn't show needs no attempt of its own
    tried.length = 0;
    expect(shorten(['location'], room(-1))).toBeNull();
    expect(tried).toEqual(['location', '']);
  });

  it('shows every chosen field on wider screens', () => {
    const html = caption(photo, ALL, false);
    expect(html).toContain('Spiral');
    expect(html).toContain('Hamburg, Germany');
    expect(html).toContain('Canon AE-1');
    expect(html).toContain('2021-06-06');
    expect(html).toContain('by Jens Mayer');
  });

  it('ends the line of data with the licence, like one more item', () => {
    const line = (data: CaptionData): string =>
      /<span class="pswp-caption__meta">(.*?)<\/span>/u.exec(
        caption(data, ALL, false),
      )?.[1] ?? '';
    expect(line({ date: '2021', license: 'all-rights-reserved' })).toBe(
      '2021 &middot; \u00A9 All Rights Reserved',
    );
    // a Creative Commons licence links to its text
    expect(line(photo)).toMatch(
      /by Jens Mayer &middot; <a class="pswp-caption__license" href="https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/"[^>]*>CC BY 4\.0<\/a>$/u,
    );
    // no dot before the first item
    expect(line({ license: 'CC0-1.0' })).toMatch(/^<a /u);
    expect(line({ license: '<Mine>' })).toBe('&lt;Mine&gt;');
  });

  it('shows only the title and the details link on phones', () => {
    expect(caption(photo, ALL, true)).toBe(
      '<span class="pswp-caption__title">Spiral</span>' +
        '<a class="pswp-caption__link" href="/photography/sample/spiral/">Details &rarr;</a>',
    );
    expect(caption({ title: 'Spiral' }, ALL, true)).toBe(
      '<span class="pswp-caption__title">Spiral</span>',
    );
    expect(caption({ location: 'Hamburg' }, ALL, true)).toBe('');
  });

  it('still follows lightbox_display_fields on every screen', () => {
    const html = caption(photo, ['location', 'camera'], false);
    expect(html).toContain('Canon AE-1');
    expect(html).not.toContain('2021-06-06');
    expect(html).not.toContain('Jens Mayer');
    expect(html).not.toContain('CC BY');
  });

  it('escapes what it prints, attributes included', () => {
    const html = caption(
      { title: '<b>Öl & "Kiez"</b>', permalink: '/a"b/' },
      ALL,
      false,
    );
    expect(html).toContain('&lt;b&gt;Öl &amp; &quot;Kiez&quot;&lt;/b&gt;');
    expect(html).toContain('href="/a&quot;b/"');
  });

  it('switches at the same width as the rest of the theme', () => {
    const js = readFileSync(SCRIPT, 'utf-8');
    expect(js).toContain("var PHONE = '(max-width: 47.999em)'");
    expect(js).toContain('window.matchMedia(PHONE).matches');
    expect(js).not.toContain('(max-width: 48em)');
  });
});

describe('kiezkicker lightbox look', () => {
  const css = readFileSync(
    resolve(import.meta.dirname, '..', 'assets', 'css', 'lightbox.css'),
    'utf-8',
  );
  const js = readFileSync(SCRIPT, 'utf-8');
  /** The last rule for exactly this selector wins. */
  const lastRule = (selector: string): string =>
    css
      .split('}')
      .filter((rule) =>
        (rule.split('{')[0] ?? '')
          .replace(/\/\*[\s\S]*?\*\//gu, '')
          .split(',')
          .some((part) => part.trim() === selector),
      )
      .pop() ?? '';

  it('lays the photo on the solid desk, in both modes', () => {
    expect(lastRule('.pswp')).toMatch(/--pswp-bg:\s*var\(--kk-desk\)/u);
    expect(js).toMatch(/bgOpacity:\s*1,/u);
  });

  it('types the caption on paper, all texts on one baseline', () => {
    expect(lastRule('.pswp-caption')).toMatch(
      /background:\s*var\(--kk-paper\)/u,
    );
    expect(lastRule('.pswp-caption')).toMatch(/align-items:\s*baseline/u);
    expect(lastRule('.pswp-caption__license')).toMatch(/color:\s*inherit/u);
  });

  it('keeps the caption on one line, a long title ends in dots', () => {
    expect(lastRule('.pswp-caption')).not.toMatch(/flex-wrap:\s*wrap/u);
    expect(css).toMatch(/\.pswp-caption \{[^}]*flex-wrap:\s*nowrap/u);
    expect(css).toMatch(
      /\.pswp-caption__title \{[^}]*text-overflow:\s*ellipsis;\s*white-space:\s*nowrap/u,
    );
  });

  it('leaves every photo the room its own caption needs', () => {
    expect(js).toMatch(/paddingFn:\s*padding/u);
    expect(js).toMatch(/bottom:\s*ruler\.offsetHeight/u);
  });
});
