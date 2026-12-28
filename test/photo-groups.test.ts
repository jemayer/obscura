import { describe, it, expect } from 'vitest';
import { byDateDesc, groupPhotos } from '../src/photo-groups.js';
import { slugifyTag } from '../src/slugs.js';
import type { Gallery, Photo, PhotoMetadata } from '../src/types.js';

function makePhoto(
  slug: string,
  tags: readonly string[],
  metadata: Partial<PhotoMetadata> = {},
  overrides: Partial<Photo> = {},
): Photo {
  return {
    slug,
    gallerySlug: 'g',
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

const gallery = (photos: Photo[]): Gallery => ({
  slug: 'g',
  title: 'g',
  listed: true,
  photos,
});

const tagsOf = (p: Photo): readonly string[] => p.metadata.tags;

describe('byDateDesc', () => {
  it('sorts newest first by metadata date, then EXIF date, undated last', () => {
    const g = gallery([]);
    const refs = [
      makePhoto('undated', []),
      makePhoto('exif', [], {}, { exif: { date: new Date('2024-03-01') } }),
      makePhoto('meta', [], { date: new Date('2024-05-01') }),
      makePhoto(
        'both',
        [],
        { date: new Date('2023-01-01') },
        {
          exif: { date: new Date('2025-01-01') },
        },
      ),
    ].map((photo) => ({ photo, gallery: g }));
    expect([...refs].sort(byDateDesc).map((r) => r.photo.slug)).toEqual([
      'meta',
      'exif',
      'both',
      'undated',
    ]);
  });
});

describe('groupPhotos', () => {
  it('groups spellings that share a slug, named by the first one, lowercased', () => {
    const groups = groupPhotos(
      [gallery([makePhoto('a', ['Berlin']), makePhoto('b', ['berlin'])])],
      tagsOf,
      slugifyTag,
    );
    expect(groups.map((g) => [g.name, g.slug, g.photos.length])).toEqual([
      ['berlin', 'berlin', 2],
    ]);
  });

  it('lists a photo once when its keys share a slug', () => {
    const groups = groupPhotos(
      [gallery([makePhoto('a', ['Berlin', 'berlin'])])],
      tagsOf,
      slugifyTag,
    );
    expect(groups[0]!.photos).toHaveLength(1);
  });

  it('skips empty keys', () => {
    const groups = groupPhotos(
      [gallery([makePhoto('a', [])])],
      (p) => [p.metadata.location],
      slugifyTag,
    );
    expect(groups).toEqual([]);
  });

  it('sorts groups by name and photos newest first', () => {
    const groups = groupPhotos(
      [
        gallery([
          makePhoto('old', ['zoo', 'art'], { date: new Date('2020-01-01') }),
          makePhoto('new', ['art'], { date: new Date('2024-01-01') }),
        ]),
      ],
      tagsOf,
      slugifyTag,
    );
    expect(groups.map((g) => g.name)).toEqual(['art', 'zoo']);
    expect(groups[0]!.photos.map((r) => r.photo.slug)).toEqual(['new', 'old']);
  });
});
