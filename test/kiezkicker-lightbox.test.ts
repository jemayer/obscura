import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

/**
 * The Kiezkicker lightbox caption: built by a pure function the script
 * exposes as `window.KKLightbox.caption`, so it can be checked without a
 * browser. On phones the caption is the title and the link to the photo
 * page, nothing else.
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

const SCRIPT = resolve(
  import.meta.dirname,
  '..',
  'themes',
  'kiezkicker',
  'assets',
  'js',
  'lightbox.js',
);

function loadCaption(): Caption {
  const sandbox: {
    window: { KKLightbox?: { caption: Caption } };
    document: { readyState: string; querySelectorAll: () => never[] };
  } = {
    window: {},
    // no gallery on the page: the script exposes its helpers and stops
    document: { readyState: 'complete', querySelectorAll: () => [] },
  };
  runInNewContext(readFileSync(SCRIPT, 'utf-8'), sandbox);
  const caption = sandbox.window.KKLightbox?.caption;
  if (!caption) throw new Error('KKLightbox.caption not exposed');
  return caption;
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
  title: 'Antifa Area',
  location: 'Hamburg, Germany',
  camera: 'Canon AE-1',
  date: '2021-06-06',
  photographer: 'Jens Mayer',
  license: 'CC-BY-4.0',
  permalink: '/photography/sample/antifa-area/',
};

describe('kiezkicker lightbox caption', () => {
  const caption = loadCaption();

  it('shows every chosen field on wider screens', () => {
    const html = caption(photo, ALL, false);
    expect(html).toContain('Antifa Area');
    expect(html).toContain('Hamburg, Germany');
    expect(html).toContain('Canon AE-1');
    expect(html).toContain('2021-06-06');
    expect(html).toContain('by Jens Mayer');
    expect(html).toContain('class="pswp-caption__license"');
    expect(html).toContain('CC BY 4.0');
  });

  it('shows only the title and the details link on phones', () => {
    expect(caption(photo, ALL, true)).toBe(
      '<span class="pswp-caption__title">Antifa Area</span>' +
        '<a class="pswp-caption__link" href="/photography/sample/antifa-area/">View details &rarr;</a>',
    );
    expect(caption({ title: 'Antifa Area' }, ALL, true)).toBe(
      '<span class="pswp-caption__title">Antifa Area</span>',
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
