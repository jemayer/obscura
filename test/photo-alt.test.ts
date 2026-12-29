import { describe, it, expect } from 'vitest';
import { photoAlt } from '../src/photo-alt.js';
import { responsiveImg } from '../src/responsive.js';
import type { Photo } from '../src/types.js';

function photo(metadata: Partial<Photo['metadata']>): Photo {
  return {
    slug: 'street/p04',
    gallerySlug: 'street',
    sourcePath: 'site/content/photos/street/p04.jpg',
    thumbnailPath: '/img/p04-800w.webp',
    variants: [{ width: 800, height: 533, path: '/img/p04-800w.webp' }],
    metadata: {
      title: '',
      location: '',
      caption: '',
      photographer: '',
      tags: [],
      license: '',
      ...metadata,
    },
  };
}

const DATE = new Date('2024-08-24T00:00:00Z');

describe('photoAlt', () => {
  it.each([
    [
      'a real title stays alone',
      { title: 'Harbour', location: 'Montreal', date: DATE },
      'Harbour',
    ],
    [
      '"Untitled" gets place and date',
      { title: 'Untitled', location: 'Montreal', date: DATE },
      'Untitled. Montreal, 24 August 2024.',
    ],
    [
      '"Untitled" gets the place alone',
      { title: 'Untitled', location: 'Montreal' },
      'Untitled. Montreal.',
    ],
    [
      '"Untitled" gets the date alone',
      { title: 'Untitled', date: DATE },
      'Untitled. 24 August 2024.',
    ],
    ['"Untitled" with neither', { title: 'Untitled' }, 'Untitled'],
    [
      '"untitled" in lower case counts too, as written',
      { title: 'untitled', location: 'Montreal' },
      'untitled. Montreal.',
    ],
    [
      'a title that only starts with "Untitled" is a real one',
      { title: 'Untitled Skyline', location: 'Montreal' },
      'Untitled Skyline',
    ],
    [
      'an empty title: place and date',
      { location: 'Montreal', date: DATE },
      'Montreal, 24 August 2024.',
    ],
    ['an empty title: the place alone', { location: 'Montreal' }, 'Montreal.'],
    ['an empty title: the date alone', { date: DATE }, '24 August 2024.'],
    [
      'a place that ends in a full stop gets no second one',
      { title: 'Untitled', location: 'Washington, D.C.' },
      'Untitled. Washington, D.C.',
    ],
    ['nothing at all: the file name', {}, 'p04'],
  ])('%s', (_name, metadata, expected) => {
    expect(photoAlt(photo(metadata))).toBe(expected);
  });
});

describe('responsiveImg', () => {
  it('describes the photo like photoAlt, escaped', () => {
    const img = responsiveImg(
      photo({ title: 'Untitled', location: 'Bar "Blau"' }),
      '',
    );
    expect(img).toContain('alt="Untitled. Bar &quot;Blau&quot;."');
  });
});
