import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { createRenderingEngine, renderBlogIndex } from '../src/rendering.js';
import type { BlogPost, Gallery, Photo, SiteConfig } from '../src/types.js';

const config: SiteConfig = {
  base_url: 'https://example.com',
  base_path: '',
  title: 'Test',
  theme: 'test',
  language: 'en',
  recent_shots_count: 12,
  images: { breakpoints: [400], webp_quality: 85, max_dimension: 2400 },
  license: 'all-rights-reserved',
  gallery_default_layout: 'masonry',
  social_links: [],
  photo_display_fields: [],
  lightbox_display_fields: [],
  read_gps_from_files: false,
  allow_config_edits: true,
};

function photo(name: string): Photo {
  return {
    slug: `g/${name}`,
    gallerySlug: 'g',
    sourcePath: `/content/photos/g/${name}.jpg`,
    metadata: {
      title: name,
      location: '',
      caption: '',
      tags: [],
      license: 'all-rights-reserved',
      photographer: '',
    },
    variants: [],
    thumbnailPath: `/assets/images/g/${name}-thumb.webp`,
  };
}

function post(slug: string, refs: readonly string[]): BlogPost {
  return {
    slug,
    frontmatter: { title: slug, date: new Date('2026-01-01'), tags: [] },
    content: '',
    excerpt: '',
    renderedContent: '',
    referencedPhotos: refs,
  };
}

describe('blog index template data', () => {
  let dir: string;
  let templates: string;
  let dist: string;

  beforeAll(async () => {
    dir = await mkdtemp(resolve(tmpdir(), 'obscura-blogindex-'));
    templates = resolve(dir, 'templates');
    dist = resolve(dir, 'dist');
    await mkdir(templates);
    await writeFile(
      resolve(templates, 'blog-index.html'),
      "{% for p in posts %}{{ p.slug }}={{ post_photos[p.slug].slug if post_photos[p.slug] else 'none' }};{% endfor %}",
    );
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("passes each post's first referenced photo, or none", async () => {
    const gallery: Gallery = {
      slug: 'g',
      title: 'G',
      listed: true,
      photos: [photo('a'), photo('b')],
    };
    const engine = createRenderingEngine(templates, config);
    await renderBlogIndex(
      engine,
      [
        post('one', ['g/a', 'g/b']),
        post('two', []),
        post('three', ['g/missing']),
      ],
      [gallery],
      dist,
    );
    const html = await readFile(resolve(dist, 'blog/index.html'), 'utf-8');
    expect(html).toBe('one=g/a;two=none;three=none;');
  });
});
