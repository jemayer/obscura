import { describe, it, expect } from 'vitest';
import { buildTagPages } from '../src/tags.js';
import type { Gallery, Photo, PhotoMetadata } from '../src/types.js';

function makePhoto(
  slug: string,
  tags: readonly string[],
  metadata: Partial<PhotoMetadata> = {},
  overrides: Partial<Photo> = {},
): Photo {
  return {
    slug,
    gallerySlug: slug.split('/')[0]!,
    sourcePath: `/tmp/${slug}.jpg`,
    metadata: {
      title: slug,
      location: '',
      caption: '',
      tags,
      license: 'all-rights-reserved',
      photographer: '',
      ...metadata,
    },
    exif: {},
    variants: [],
    thumbnailPath: '',
    ...overrides,
  };
}

function makeGallery(slug: string, photos: Photo[]): Gallery {
  return { slug, title: slug, listed: true, photos };
}

describe('buildTagPages', () => {
  it('returns no pages when no photo has tags', () => {
    const gallery = makeGallery('g', [makePhoto('g/a', [])]);
    expect(buildTagPages([gallery])).toEqual([]);
  });

  it('lists a photo on the page of every one of its tags', () => {
    const photo = makePhoto('g/a', ['street', 'night']);
    const pages = buildTagPages([makeGallery('g', [photo])]);
    expect(pages.map((p) => p.tag)).toEqual(['night', 'street']);
    for (const page of pages) {
      expect(page.photos.map((p) => p.photo.slug)).toEqual(['g/a']);
    }
  });

  it('groups tags case-insensitively under the lowercased tag', () => {
    const pages = buildTagPages([
      makeGallery('g', [
        makePhoto('g/a', ['Berlin']),
        makePhoto('g/b', ['berlin']),
        makePhoto('g/c', ['BERLIN']),
      ]),
    ]);
    expect(pages).toHaveLength(1);
    expect(pages[0]!.tag).toBe('berlin');
    expect(pages[0]!.photos).toHaveLength(3);
  });

  it('lists a photo once when it has the same tag in two spellings', () => {
    const pages = buildTagPages([
      makeGallery('g', [makePhoto('g/a', ['Berlin', 'berlin'])]),
    ]);
    expect(pages.map((p) => p.slug)).toEqual(['berlin']);
    expect(pages[0]!.photos).toHaveLength(1);
  });

  it('collects photos across galleries and remembers each photo’s gallery', () => {
    const street = makeGallery('street', [makePhoto('street/a', ['bw'])]);
    const travel = makeGallery('travel', [makePhoto('travel/b', ['bw'])]);
    const [page] = buildTagPages([street, travel]);
    expect(
      page!.photos.map((p) => `${p.gallery.slug}:${p.photo.slug}`).sort(),
    ).toEqual(['street:street/a', 'travel:travel/b']);
  });

  it('sorts photos newest first, using the EXIF date when metadata has none', () => {
    const pages = buildTagPages([
      makeGallery('g', [
        makePhoto('g/old', ['x'], { date: new Date('2020-01-01') }),
        makePhoto('g/undated', ['x']),
        makePhoto(
          'g/exif-only',
          ['x'],
          {},
          { exif: { date: new Date('2024-01-01') } },
        ),
        makePhoto('g/new', ['x'], { date: new Date('2025-01-01') }),
      ]),
    ]);
    expect(pages[0]!.photos.map((p) => p.photo.slug)).toEqual([
      'g/new',
      'g/exif-only',
      'g/old',
      'g/undated',
    ]);
  });

  it('sorts tag pages alphabetically', () => {
    const pages = buildTagPages([
      makeGallery('g', [makePhoto('g/a', ['zebra', 'apple', 'mango'])]),
    ]);
    expect(pages.map((p) => p.tag)).toEqual(['apple', 'mango', 'zebra']);
  });

  it('slugifies tags for URLs', () => {
    const pages = buildTagPages([
      makeGallery('g', [makePhoto('g/a', ['Baltic Sea', 'film_photography'])]),
    ]);
    expect(pages.map((p) => p.slug)).toEqual([
      'baltic-sea',
      'film-photography',
    ]);
  });
});
