import { describe, it, expect } from 'vitest';
import { parseHeroImage } from '../src/hero-image.js';
import { selectHeroPhotos } from '../src/rendering.js';
import type { Photo, Gallery, SiteConfig } from '../src/types.js';

/** Minimal photo stub with the fields selectHeroPhotos needs. */
function makePhoto(
  slug: string,
  gallerySlug: string,
  width: number,
  height: number,
): Photo {
  return {
    slug: `${gallerySlug}/${slug}`,
    gallerySlug,
    sourcePath: `/content/photos/${gallerySlug}/${slug}.jpg`,
    metadata: {
      title: slug,
      location: '',
      caption: '',
      tags: [],
      license: 'all-rights-reserved',
      photographer: '',
    },
    variants: [
      {
        width,
        height,
        path: `/assets/images/${gallerySlug}/${slug}-2400w.webp`,
      },
    ],
    thumbnailPath: `/assets/images/${gallerySlug}/${slug}-thumb.webp`,
  };
}

function makeGallery(slug: string, photos: Photo[]): Gallery {
  return {
    slug,
    title: slug,
    listed: true,
    photos,
  };
}

type Entry = { photo: Photo; gallery: Gallery };

const selectHeroImage = (
  recent: readonly Entry[],
  galleries: readonly Gallery[],
  configured: SiteConfig['hero_image'],
): Entry | undefined => selectHeroPhotos(recent, galleries, configured).main;

describe('the main hero photo', () => {
  const landscape = makePhoto('sunset', 'travel', 2400, 1600);
  const portrait = makePhoto('tower', 'travel', 1600, 2400);
  const square = makePhoto('flower', 'nature', 2000, 2000);

  const gallery = makeGallery('travel', [landscape, portrait]);
  const natureGallery = makeGallery('nature', [square]);

  const recentPhotos = [
    { photo: portrait, gallery },
    { photo: landscape, gallery },
    { photo: square, gallery: natureGallery },
  ];

  it('returns configured hero image when set, even if auto-selection would skip it', () => {
    // A portrait: auto-selection would pick travel/sunset instead, so this
    // only passes if the configured value is actually used.
    const result = selectHeroImage(
      recentPhotos,
      [gallery, natureGallery],
      'travel/tower',
    );
    expect(result).toBeDefined();
    expect(result!.photo.slug).toBe('travel/tower');
  });

  it('accepts the configured photo as its file name (obscura-zvsy)', () => {
    const result = selectHeroImage(
      recentPhotos,
      [gallery, natureGallery],
      'travel/Tower.JPG',
    );
    expect(result!.photo.slug).toBe('travel/tower');
  });

  it('falls back to first landscape photo when no config', () => {
    const result = selectHeroImage(
      recentPhotos,
      [gallery, natureGallery],
      undefined,
    );
    expect(result).toBeDefined();
    expect(result!.photo.slug).toBe('travel/sunset');
  });

  it('skips portrait and square photos in auto-selection', () => {
    const portraitOnly = [
      { photo: portrait, gallery },
      { photo: square, gallery: natureGallery },
    ];
    const result = selectHeroImage(
      portraitOnly,
      [gallery, natureGallery],
      undefined,
    );
    expect(result).toBeUndefined();
  });

  it('returns undefined when no photos available', () => {
    const result = selectHeroImage([], [], undefined);
    expect(result).toBeUndefined();
  });

  it('falls back to auto-selection when configured hero image is not found', () => {
    const result = selectHeroImage(
      recentPhotos,
      [gallery],
      'nonexistent/photo',
    );
    expect(result).toBeDefined();
    expect(result!.photo.slug).toBe('travel/sunset');
  });

  it('skips photos with no variants', () => {
    const noVariants: Photo = {
      ...landscape,
      slug: 'travel/empty',
      variants: [],
    };
    const items = [{ photo: noVariants, gallery }];
    const result = selectHeroImage(items, [gallery], undefined);
    expect(result).toBeUndefined();
  });
});

describe('the second hero photo', () => {
  const wide = makePhoto('sunset', 'travel', 2400, 1600);
  const wide2 = makePhoto('beach', 'travel', 2400, 1600);
  const tall = makePhoto('tower', 'travel', 1600, 2400);
  const tall2 = makePhoto('tree', 'travel', 1600, 2400);
  const square = makePhoto('flower', 'travel', 2000, 2000);
  const gallery = makeGallery('travel', [wide, wide2, tall, tall2, square]);
  const recent = [square, tall, wide, tall2, wide2].map((photo) => ({
    photo,
    gallery,
  }));
  const slugs = (
    configured: SiteConfig['hero_image'],
    photos = recent,
  ): (string | undefined)[] => {
    const { main, second } = selectHeroPhotos(photos, [gallery], configured);
    return [main?.photo.slug, second?.photo.slug];
  };

  it.each<[string, SiteConfig['hero_image'], (string | undefined)[]]>([
    ['is the newest upright one', undefined, ['travel/sunset', 'travel/tower']],
    [
      'is left out beside a single one',
      'travel/tree',
      ['travel/tree', undefined],
    ],
    [
      'is the one named, whatever its shape',
      ['travel/tree', 'travel/Beach.jpg'],
      ['travel/tree', 'travel/beach'],
    ],
    [
      'is picked when no photo has its name',
      ['travel/beach', 'travel/nope'],
      ['travel/beach', 'travel/tower'],
    ],
    [
      'is never the main one again when picked',
      ['travel/tower', 'travel/nope'],
      ['travel/tower', 'travel/tree'],
    ],
    [
      'stays when only the main one is not found',
      ['travel/nope', 'travel/tree'],
      ['travel/sunset', 'travel/tree'],
    ],
    [
      'is left out when both names mean the same photo',
      ['travel/tower', 'travel/tower.jpg'],
      ['travel/tower', undefined],
    ],
  ])('%s', (_case, configured, expected) => {
    expect(slugs(configured)).toEqual(expected);
  });

  it('needs a main one, and an upright photo', () => {
    expect(slugs(undefined, [{ photo: tall, gallery }])).toEqual([
      undefined,
      undefined,
    ]);
    expect(slugs(undefined, [{ photo: wide, gallery }])).toEqual([
      'travel/sunset',
      undefined,
    ]);
  });
});

describe('parseHeroImage', () => {
  it.each<[unknown, SiteConfig['hero_image']]>([
    ['a/b', 'a/b'],
    ['', undefined],
    [48, undefined],
    [undefined, undefined],
    [[], undefined],
    [['a/b'], 'a/b'],
    [
      ['a/b', 'a/c'],
      ['a/b', 'a/c'],
    ],
    [
      ['a/b', null, 'a/c', 'a/d'],
      ['a/b', 'a/c'],
    ],
  ])('reads %j', (raw, expected) => {
    expect(parseHeroImage(raw)).toEqual(expected);
  });
});
