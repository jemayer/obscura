import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  afterEach,
  vi,
} from 'vitest';
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { createRenderingEngine, renderHomepage } from '../src/rendering.js';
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

describe('homepage template data', () => {
  let dir: string;
  let templates: string;
  let dist: string;

  beforeAll(async () => {
    dir = await mkdtemp(resolve(tmpdir(), 'obscura-homepage-'));
    templates = resolve(dir, 'templates');
    dist = resolve(dir, 'dist');
    await mkdir(templates);
    await writeFile(
      resolve(templates, 'homepage.html'),
      '{% for g in galleries %}{{ g.slug }},{% endfor %}|{{ build_month }}',
    );
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function renderWith(galleries: readonly Gallery[]): Promise<string> {
    const engine = createRenderingEngine(templates, config);
    await renderHomepage(engine, galleries, [], undefined, dist);
    return readFile(resolve(dist, 'index.html'), 'utf-8');
  }

  it('passes only listed galleries, in config order', async () => {
    const html = await renderWith([
      gallery('b', true),
      gallery('hidden', false),
      gallery('a', true),
    ]);
    expect(html.startsWith('b,a,|')).toBe(true);
  });

  it('exposes build_month as MM/YYYY', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 18, 23, 0));
    const html = await renderWith([]);
    expect(html.endsWith('|12/2026')).toBe(true);
  });
});
