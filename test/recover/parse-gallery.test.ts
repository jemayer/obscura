import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  parseGalleryPage,
  parseGalleryIndex,
  parseGalleryContent,
  parseGalleryOverviewContent,
  withoutDefaultLayout,
} from '../../src/recover/parse-gallery.js';

const fixture = (name: string): string =>
  readFileSync(resolve(import.meta.dirname, 'fixtures', name), 'utf-8');

describe('parseGalleryPage', () => {
  it('extracts slug, title, description, and layout', () => {
    const html = fixture('gallery-sample.html');
    const listedSlugs = new Set(['sample', 'landscapes']);
    const result = parseGalleryPage(
      html,
      'https://example.com/photography/sample/',
      listedSlugs,
    );
    expect(result.value.entry).toMatchObject({
      slug: 'sample',
      title: 'Sample Gallery',
      description: 'A sample gallery to demonstrate the structure.',
      listed: true,
      layout: 'masonry',
    });
  });

  it('marks unlisted galleries when slug not in listed set', () => {
    const html = fixture('gallery-sample.html');
    const result = parseGalleryPage(
      html,
      'https://example.com/photography/sample/',
      new Set(),
    );
    expect(result.value.entry.listed).toBe(false);
  });

  // With an index.md, themes show its text instead of the description; only
  // og:description still has it (obscura-fl96)
  it('reads the description from og:description when the page shows none', () => {
    const result = parseGalleryPage(
      '<head><meta property="og:description" content="Fog &amp; rain"></head>' +
        '<h1>Sample</h1><div class="gallery-content"><p>Own text.</p></div>',
      'https://example.com/photography/sample/',
      new Set(['sample']),
    );
    expect(result.value.entry.description).toBe('Fog & rain');
  });

  it('leaves the description out when the page has none anywhere', () => {
    const result = parseGalleryPage(
      '<h1>Sample</h1><div class="gallery-content"><p>Own text.</p></div>',
      'https://example.com/photography/sample/',
      new Set(['sample']),
    );
    expect(result.value.entry).not.toHaveProperty('description');
  });
});

describe('gallery layout (obscura-72c6)', () => {
  const layoutOf = (html: string): string | undefined =>
    parseGalleryPage(
      `<h1>Sample</h1>${html}`,
      'https://example.com/photography/sample/',
      new Set(['sample']),
    ).value.entry.layout;

  it('reads data-default-layout from the photo grid', () => {
    expect(
      layoutOf('<div class="gallery-grid" data-default-layout="grid"></div>'),
    ).toBe('grid');
    expect(
      layoutOf(
        '<div class="gallery-grid" data-default-layout="masonry"></div>',
      ),
    ).toBe('masonry');
  });

  it('finds none when the theme writes none, or an unknown one', () => {
    expect(layoutOf('<div class="gallery-grid"></div>')).toBeUndefined();
    expect(
      layoutOf('<div class="gallery-grid" data-default-layout="pile"></div>'),
    ).toBeUndefined();
  });

  it('keeps a layout only where it differs from the site default', () => {
    const entry = { slug: 'a', title: 'A', listed: true };
    const grid = { ...entry, layout: 'grid' as const };
    expect(withoutDefaultLayout(grid, 'grid')).toEqual(entry);
    expect(withoutDefaultLayout(grid, 'masonry')).toEqual(grid);
    expect(withoutDefaultLayout(grid, undefined)).toEqual(grid);
  });
});

describe('parseGalleryIndex', () => {
  it('returns the slugs of listed galleries', () => {
    const html = fixture('gallery-index.html');
    const slugs = parseGalleryIndex(html, 'https://example.com');
    expect([...slugs].sort()).toEqual(['landscapes', 'sample']);
  });
});

describe('parseGalleryContent', () => {
  it('extracts the rendered .gallery-content section as Markdown', () => {
    const html = fixture('gallery-with-content.html');
    const result = parseGalleryContent(html);
    expect(result).not.toBeNull();
    expect(result?.markdownBody).toContain(
      'This is intro prose <u>rendered</u> from',
    );
    expect(result?.markdownBody).toContain('Second paragraph');
  });

  it('returns null when there is no .gallery-content section', () => {
    const html = fixture('gallery-sample.html');
    const result = parseGalleryContent(html);
    expect(result).toBeNull();
  });
});

describe('parseGalleryOverviewContent', () => {
  // The gallery overview's own text, site/content/photos/index.md
  // (obscura-9327)
  it('returns the overview text as Markdown', () => {
    const html =
      '<main><h1>Galleries</h1><div class="gallery-index-content page-body">' +
      '<blockquote><p>»Nothing is original.« – Jim Jarmusch</p></blockquote>' +
      '</div></main>';
    expect(parseGalleryOverviewContent(html)).toBe(
      '> »Nothing is original.« – Jim Jarmusch',
    );
  });

  it('returns null when the overview has no text of its own', () => {
    expect(
      parseGalleryOverviewContent('<main><h1>Galleries</h1></main>'),
    ).toBeNull();
  });
});
