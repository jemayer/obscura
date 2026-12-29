import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { createRenderingEngine, renderGalleryPage } from '../src/rendering.js';
import type { Gallery, SiteConfig } from '../src/types.js';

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

function gallery(slug: string, listed: boolean): Gallery {
  return { slug, title: slug, listed, photos: [] };
}

describe('gallery page template data', () => {
  let dir: string;
  let templates: string;
  let dist: string;

  beforeAll(async () => {
    dir = await mkdtemp(resolve(tmpdir(), 'obscura-gallery-'));
    templates = resolve(dir, 'templates');
    dist = resolve(dir, 'dist');
    await mkdir(templates);
    await writeFile(
      resolve(templates, 'gallery.html'),
      '{{ gallery.slug }}|{% for g in galleries %}{{ g.slug }},{% endfor %}',
    );
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('passes the listed galleries to a gallery page, in config order', async () => {
    const galleries = [
      gallery('b', true),
      gallery('hidden', false),
      gallery('a', true),
    ];
    const engine = createRenderingEngine(templates, config);
    await renderGalleryPage(engine, galleries[0]!, galleries, dist);
    const html = await readFile(
      resolve(dist, 'photography', 'b', 'index.html'),
      'utf-8',
    );
    expect(html).toBe('b|b,a,');
  });
});
