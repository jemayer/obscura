import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { recoverUnlistedGallery } from '../../src/recover/unlisted-gallery.js';
import { unlistedGalleryWarning } from '../../src/recover/report.js';

// An unlisted gallery has a page of its own since 0.5.0 (obscura-cgf1), at
// /photography/<slug>/, but it is in no list: recovery knows the slug only
// from its photos' URLs and fetches the page directly.

const GALLERY_HTML = readFileSync(
  resolve(import.meta.dirname, 'fixtures', 'gallery-sample.html'),
  'utf-8',
);

describe('recoverUnlistedGallery', () => {
  it('recovers the gallery from its page, unlisted', async () => {
    const fetched: string[] = [];
    const result = await recoverUnlistedGallery(
      'sample',
      'https://example.com',
      new Set(['other']),
      (url) => {
        fetched.push(url);
        return Promise.resolve(GALLERY_HTML);
      },
    );
    expect(fetched).toEqual(['https://example.com/photography/sample/']);
    expect(result.entry).toMatchObject({
      slug: 'sample',
      title: 'Sample Gallery',
      listed: false,
    });
    expect(result.html).toBe(GALLERY_HTML);
    expect(result.warnings).toEqual([]);
  });

  it('falls back to the slug when the page is missing (built before 0.5.0)', async () => {
    const result = await recoverUnlistedGallery(
      'post-assets',
      'https://example.com',
      new Set(),
      () =>
        Promise.reject(
          new Error(
            'HTTP 404 fetching https://example.com/photography/post-assets/',
          ),
        ),
    );
    expect(result.entry).toEqual({
      slug: 'post-assets',
      title: 'post-assets',
      listed: false,
    });
    expect(result.html).toBeNull();
    expect(result.warnings).toEqual([unlistedGalleryWarning('post-assets')]);
  });

  it('names the failure when the page exists but could not be fetched', async () => {
    const result = await recoverUnlistedGallery(
      'post-assets',
      'https://example.com',
      new Set(),
      () =>
        Promise.reject(
          new Error(
            'HTTP 503 fetching https://example.com/photography/post-assets/',
          ),
        ),
    );
    expect(result.entry).toEqual({
      slug: 'post-assets',
      title: 'post-assets',
      listed: false,
    });
    expect(result.warnings).toEqual([
      {
        category: 'gallery',
        subject: 'post-assets',
        message:
          'unlisted gallery page failed to fetch/parse: HTTP 503 fetching https://example.com/photography/post-assets/; title derived from slug, no description/layout available',
      },
    ]);
  });
});
