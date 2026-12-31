import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  linkedPhotoUrls,
  photoUrlsToRecover,
} from '../../src/recover/photo-shortcodes.js';

// Hidden photos (listed: false) aren't in the sitemap; recovery finds the
// ones a post or page links to through its photo cards (obscura-cgf1).

const fixture = (name: string): string =>
  readFileSync(resolve(import.meta.dirname, 'fixtures', name), 'utf-8');

describe('linkedPhotoUrls', () => {
  it('returns the photo pages a page links to, as absolute URLs', () => {
    expect(
      linkedPhotoUrls(
        fixture('page-with-photo.html'),
        'https://example.com/showcase/',
      ),
    ).toEqual(['https://example.com/photography/sample/sample-02/']);
  });

  it('lists each photo once and ignores links that are not photo cards', () => {
    const html = `<main>
      <a href="/photography/sample/sample-09/">a plain link</a>
      <div class="photo-card"><a href="/sub/photography/a/b/">x</a></div>
      <div class="photo-card"><a href="/sub/photography/a/b/">x</a></div>
    </main>`;
    expect(linkedPhotoUrls(html, 'https://example.com/sub/blog/p/')).toEqual([
      'https://example.com/sub/photography/a/b/',
    ]);
  });
});

describe('photoUrlsToRecover', () => {
  const card = (href: string): string =>
    `<div class="photo-card"><a href="${href}">x</a></div>`;

  it('adds the photos linked from posts and pages to the sitemap ones, each once', () => {
    expect(
      photoUrlsToRecover({
        baseUrl: 'https://example.com',
        sitemapPhotos: ['https://example.com/photography/a/one/'],
        pages: [
          ['https://example.com/blog/p/', card('/photography/a/one/')],
          ['https://example.com/blog/q/', card('/photography/assets/two/')],
        ],
      }),
    ).toEqual([
      'https://example.com/photography/a/one/',
      'https://example.com/photography/assets/two/',
    ]);
  });

  it('adds a configured hero image, which may be a hidden photo', () => {
    expect(
      photoUrlsToRecover({
        baseUrl: 'https://example.com/sub',
        sitemapPhotos: [],
        pages: [],
        heroImage: 'post-assets/köln',
      }),
    ).toEqual(['https://example.com/sub/photography/post-assets/k%C3%B6ln/']);
    expect(
      photoUrlsToRecover({
        baseUrl: 'https://example.com',
        sitemapPhotos: [],
        pages: [],
        heroImage: ['a/one', 'a/two'],
      }),
    ).toEqual([
      'https://example.com/photography/a/one/',
      'https://example.com/photography/a/two/',
    ]);
  });
});
