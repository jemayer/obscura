import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parsePhotoPage } from '../../src/recover/parse-photo.js';

const fixture = (name: string): string =>
  readFileSync(resolve(import.meta.dirname, 'fixtures', name), 'utf-8');

describe('parsePhotoPage', () => {
  it('decodes non-Latin slugs from a percent-encoded URL (ADR-019)', () => {
    const result = parsePhotoPage(
      fixture('photo-full.html'),
      'https://example.com/photography/%E6%9D%B1%E4%BA%AC/%E5%AF%BA/',
    );
    expect(result.value.gallerySlug).toBe('東京');
    expect(result.value.photoSlug).toBe('寺');
  });

  it('reads a hidden photo (obscura-cgf1)', () => {
    const url = 'https://example.com/photography/sample/sample-01/';
    const hidden = parsePhotoPage(fixture('photo-hidden.html'), url);
    expect(hidden.value.metadata.listed).toBe(false);
    const listed = parsePhotoPage(fixture('photo-full.html'), url);
    expect(listed.value.metadata.listed).toBeUndefined();
  });

  it('extracts every field from a fully populated page', () => {
    const html = fixture('photo-full.html');
    const result = parsePhotoPage(
      html,
      'https://example.com/photography/sample/sample-01/',
    );
    expect(result.value.gallerySlug).toBe('sample');
    expect(result.value.photoSlug).toBe('sample-01');
    expect(result.value.metadata).toMatchObject({
      title: 'The BRXTN Photographer',
      caption: 'The creator of Obscura, caught in the act of finishing a roll.',
      camera: 'Canon AE-1',
      lens: 'Canon FD 50mm 1:1.8',
      focal_length: 50,
      aperture: 1.8,
      iso: 100,
      shutter_speed: '1/200',
      location: 'Hamburg, Germany',
      photographer: 'Jane Roe',
      license: 'CC-BY-4.0',
      tags: ['monochrome', 'people'],
    });
    expect(result.value.metadata.date).toEqual(new Date('2017-07-02'));
    expect(result.value.imageUrl).toBe(
      'https://example.com/img/photos/sample/sample-01-2400.webp',
    );
    expect(result.value.imageExt).toBe('.webp');
    expect(result.warnings).toHaveLength(0);
  });

  it('reads tags and the location that have no page', () => {
    // Tags and the location only hidden photos have get no page, so they
    // aren't links (obscura-cgf1)
    const result = parsePhotoPage(
      fixture('photo-unlinked.html'),
      'https://example.com/photography/sample/sample-01/',
    );
    expect(result.value.metadata).toMatchObject({
      location: 'Secret Place',
      tags: ['monochrome', 'private-client', 'people'],
    });
  });

  it('emits only the title when no other metadata is present', () => {
    const html = fixture('photo-minimal.html');
    const result = parsePhotoPage(
      html,
      'https://example.com/photography/sample/lonely/',
    );
    expect(result.value.metadata).toEqual({ title: 'Lonely' });
    expect(result.value.imageUrl).toBe(
      'https://example.com/img/photos/sample/lonely.jpg',
    );
  });

  it('maps the "All Rights Reserved" display label back to all-rights-reserved', () => {
    const html = fixture('photo-arr-license.html');
    const result = parsePhotoPage(
      html,
      'https://example.com/photography/sample/arr/',
    );
    expect(result.value.metadata.license).toBe('all-rights-reserved');
  });

  it('extracts only the matched parts of a partial settings line', () => {
    const html = fixture('photo-partial-settings.html');
    const result = parsePhotoPage(
      html,
      'https://example.com/photography/sample/partial/',
    );
    expect(result.value.metadata.aperture).toBe(1.8);
    expect(result.value.metadata.iso).toBe(100);
    expect(result.value.metadata.focal_length).toBeUndefined();
    expect(result.value.metadata.shutter_speed).toBeUndefined();
  });

  // Sites built with 0.6.1 or older show "2ss" (obscura-yai2)
  it.each([
    ['2s', '2'],
    ['2ss', '2'],
    ['1.3ss', '1.3'],
    ['1/250s', '1/250'],
    ['0.8s', '0.8'],
  ])('reads the shutter speed from "%s"', (shown, expected) => {
    const html = fixture('photo-full.html').replace('1/200s', shown);
    expect(html).toContain(shown);
    const result = parsePhotoPage(
      html,
      'https://example.com/photography/sample/sample-01/',
    );
    expect(result.value.metadata.shutter_speed).toBe(expected);
  });
});
