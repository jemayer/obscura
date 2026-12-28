import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { resolve } from 'node:path';
import {
  cp,
  rm,
  access,
  readFile,
  readdir,
  symlink,
  mkdir,
  writeFile,
} from 'node:fs/promises';
import { build } from '../src/build.js';

const FIXTURE_DIR = resolve(import.meta.dirname, 'fixtures', 'site');
const WORK_DIR = resolve(import.meta.dirname, 'fixtures', 'site-work');
const THEME_SRC = resolve(import.meta.dirname, '..', 'themes', 'editorial');
const GALLERY_DIR = resolve(
  WORK_DIR,
  'site',
  'content',
  'photos',
  'test-gallery',
);

/** Value of a `<meta property|name="key" content="...">` tag, if present. */
function metaContent(html: string, key: string): string | undefined {
  const match = new RegExp(
    `<meta (?:property|name)="${key}" content="([^"]*)">`,
    'u',
  ).exec(html);
  return match?.[1];
}

describe('full build pipeline', () => {
  beforeAll(async () => {
    // Copy fixture to a work directory so we don't pollute
    await rm(WORK_DIR, { recursive: true, force: true });
    await cp(FIXTURE_DIR, WORK_DIR, { recursive: true });
    // Symlink the real editorial theme (built-in themes stay at project root).
    // The fixture's empty themes/ dir isn't tracked by git, so create it.
    await mkdir(resolve(WORK_DIR, 'themes'), { recursive: true });
    await symlink(THEME_SRC, resolve(WORK_DIR, 'themes', 'editorial'));
    // A second photo without a caption, to exercise the og:description
    // fallback. Added to the work copy only, so other tests keep the fixture.
    await cp(
      resolve(GALLERY_DIR, 'test-photo.jpg'),
      resolve(GALLERY_DIR, 'no-caption.jpg'),
    );
    await writeFile(
      resolve(GALLERY_DIR, 'no-caption.yaml'),
      'title: No Caption\ndate: 2024-06-15\nlocation: Hamburg, Germany\n',
    );
  });

  afterAll(async () => {
    await rm(WORK_DIR, { recursive: true, force: true });
  });

  it('completes a build successfully', async () => {
    const result = await build(WORK_DIR);
    expect(result.success).toBe(true);
    expect(result.photoCount).toBe(3);
    // The pages a visitor can open: no feed, no sitemap (obscura-z3x6)
    const files = await readdir(resolve(WORK_DIR, 'dist'), { recursive: true });
    expect(result.pageCount).toBe(
      files.filter((file) => file.endsWith('.html')).length,
    );
  });

  it('generates index.html (homepage)', async () => {
    const path = resolve(WORK_DIR, 'dist', 'index.html');
    await expect(access(path)).resolves.toBeUndefined();
    const html = await readFile(path, 'utf-8');
    expect(html).toContain('Test Site');
    expect(html).toContain('Recent Shots');
  });

  it('generates gallery index at photography/index.html', async () => {
    const path = resolve(WORK_DIR, 'dist', 'photography', 'index.html');
    await expect(access(path)).resolves.toBeUndefined();
    const html = await readFile(path, 'utf-8');
    expect(html).toContain('Test Gallery');
  });

  it('generates gallery page', async () => {
    const path = resolve(
      WORK_DIR,
      'dist',
      'photography',
      'test-gallery',
      'index.html',
    );
    await expect(access(path)).resolves.toBeUndefined();
  });

  it('generates photo permalink', async () => {
    const path = resolve(
      WORK_DIR,
      'dist',
      'photography',
      'test-gallery',
      'test-photo',
      'index.html',
    );
    await expect(access(path)).resolves.toBeUndefined();
    const html = await readFile(path, 'utf-8');
    expect(html).toContain('Test Photo');
    expect(html).toContain('Berlin, Germany');
    expect(html).toContain('Test Camera');
    expect(html).toContain('<time datetime="2024-06-15">15 June 2024</time>');
  });

  it('photo permalink has backlinks to referencing post', async () => {
    const path = resolve(
      WORK_DIR,
      'dist',
      'photography',
      'test-gallery',
      'test-photo',
      'index.html',
    );
    const html = await readFile(path, 'utf-8');
    expect(html).toContain('Hello World');
    expect(html).toContain('Referenced in');
  });

  it('generates blog index', async () => {
    const path = resolve(WORK_DIR, 'dist', 'blog', 'index.html');
    await expect(access(path)).resolves.toBeUndefined();
    const html = await readFile(path, 'utf-8');
    expect(html).toContain('Hello World');
    expect(html).toMatch(
      /<time[^>]*datetime="2024-06-20">\s*20 June 2024\s*<\/time>/u,
    );
  });

  it('generates blog post page', async () => {
    const path = resolve(WORK_DIR, 'dist', 'blog', 'hello-world', 'index.html');
    await expect(access(path)).resolves.toBeUndefined();
    const html = await readFile(path, 'utf-8');
    expect(html).toMatch(
      /<time class="post-header__date" datetime="2024-06-20">\s*20 June 2024\s*<\/time>/u,
    );
  });

  it('generates about page', async () => {
    const path = resolve(WORK_DIR, 'dist', 'about', 'index.html');
    await expect(access(path)).resolves.toBeUndefined();
    const html = await readFile(path, 'utf-8');
    // The page body, not just the "About" label every page has in its nav.
    expect(html).toContain('<p>This is the about page.</p>');
  });

  it('generates 404 page', async () => {
    const path = resolve(WORK_DIR, 'dist', '404.html');
    await expect(access(path)).resolves.toBeUndefined();
  });

  it('generates RSS feed', async () => {
    const path = resolve(WORK_DIR, 'dist', 'feed.xml');
    await expect(access(path)).resolves.toBeUndefined();
    const xml = await readFile(path, 'utf-8');
    expect(xml).toContain('<rss');
    // RSS 2.0 requires RFC 822 dates, not ISO 8601.
    expect(xml).toContain('<pubDate>Thu, 20 Jun 2024 00:00:00 GMT</pubDate>');
    expect(xml).toContain('Hello World');
    expect(xml).toContain('test.example.com');
  });

  it('generates sitemap', async () => {
    const path = resolve(WORK_DIR, 'dist', 'sitemap.xml');
    await expect(access(path)).resolves.toBeUndefined();
    const xml = await readFile(path, 'utf-8');
    expect(xml).toContain('<urlset');
    expect(xml).toContain('test.example.com/photography/');
    expect(xml).toContain('test.example.com/blog/hello-world/');
  });

  it('copies theme assets', async () => {
    const cssPath = resolve(
      WORK_DIR,
      'dist',
      'assets',
      'theme',
      'css',
      'style.css',
    );
    await expect(access(cssPath)).resolves.toBeUndefined();
  });

  it('copies PhotoSwipe vendor assets', async () => {
    const pswpPath = resolve(
      WORK_DIR,
      'dist',
      'assets',
      'vendor',
      'photoswipe',
      'photoswipe.esm.min.js',
    );
    await expect(access(pswpPath)).resolves.toBeUndefined();
  });

  it('generates image variants', async () => {
    // The 100x80 source is smaller than every breakpoint (400, 800), so it
    // gets exactly one variant at native size, plus the thumbnail.
    const imgDir = resolve(
      WORK_DIR,
      'dist',
      'assets',
      'images',
      'test-gallery',
    );
    const files = (await readdir(imgDir)).sort();
    expect(files).toEqual(
      [
        'no-caption-100w.webp',
        'no-caption-thumb.webp',
        'test-photo-100w.webp',
        'test-photo-thumb.webp',
      ].sort(),
    );
  });

  it('photo page displays default license', async () => {
    const path = resolve(
      WORK_DIR,
      'dist',
      'photography',
      'test-gallery',
      'test-photo',
      'index.html',
    );
    const html = await readFile(path, 'utf-8');
    expect(html).toContain('License');
    expect(html).toContain('All Rights Reserved');
  });

  it('photo page includes schema.org structured data with license', async () => {
    const path = resolve(
      WORK_DIR,
      'dist',
      'photography',
      'test-gallery',
      'test-photo',
      'index.html',
    );
    const html = await readFile(path, 'utf-8');
    expect(html).toContain('"@type": "ImageObject"');
    expect(html).toContain('"copyrightNotice"');
  });

  it('gallery page includes data-pswp-license attribute', async () => {
    const path = resolve(
      WORK_DIR,
      'dist',
      'photography',
      'test-gallery',
      'index.html',
    );
    const html = await readFile(path, 'utf-8');
    expect(html).toContain('data-pswp-license="all-rights-reserved"');
  });

  it('photo page og:description uses the caption when present', async () => {
    const path = resolve(
      WORK_DIR,
      'dist',
      'photography',
      'test-gallery',
      'test-photo',
      'index.html',
    );
    const html = await readFile(path, 'utf-8');
    expect(metaContent(html, 'og:description')).toBe('A photo for testing');
  });

  it('photo page og:description falls back to location + date when no caption', async () => {
    const path = resolve(
      WORK_DIR,
      'dist',
      'photography',
      'test-gallery',
      'no-caption',
      'index.html',
    );
    const html = await readFile(path, 'utf-8');
    // West of UTC this currently renders 14 June — see obscura-60yl.
    expect(metaContent(html, 'og:description')).toBe(
      'Hamburg, Germany · 15 June 2024',
    );
  });

  it('photo page includes og:image and twitter:card when variants exist', async () => {
    const path = resolve(
      WORK_DIR,
      'dist',
      'photography',
      'test-gallery',
      'test-photo',
      'index.html',
    );
    const html = await readFile(path, 'utf-8');
    expect(metaContent(html, 'og:image')).toBe(
      'https://test.example.com/assets/images/test-gallery/test-photo-100w.webp',
    );
    expect(metaContent(html, 'og:image:width')).toBe('100');
    expect(metaContent(html, 'og:image:height')).toBe('80');
    expect(metaContent(html, 'twitter:card')).toBe('summary_large_image');
    expect(metaContent(html, 'og:type')).toBe('article');
    expect(metaContent(html, 'og:title')).toBe('Test Photo');
    expect(metaContent(html, 'og:url')).toBe(
      'https://test.example.com/photography/test-gallery/test-photo/',
    );
  });

  it('gallery page includes og:title and og:url', async () => {
    const path = resolve(
      WORK_DIR,
      'dist',
      'photography',
      'test-gallery',
      'index.html',
    );
    const html = await readFile(path, 'utf-8');
    expect(metaContent(html, 'og:title')).toBe('Test Gallery');
    expect(metaContent(html, 'og:url')).toBe(
      'https://test.example.com/photography/test-gallery/',
    );
  });

  it('homepage includes og:type and og:title', async () => {
    const path = resolve(WORK_DIR, 'dist', 'index.html');
    const html = await readFile(path, 'utf-8');
    expect(metaContent(html, 'og:type')).toBe('website');
    expect(metaContent(html, 'og:title')).toBe('Test Site');
  });

  it('static page includes og:title and og:url', async () => {
    const path = resolve(WORK_DIR, 'dist', 'about', 'index.html');
    const html = await readFile(path, 'utf-8');
    expect(metaContent(html, 'og:title')).toBe('About');
    expect(metaContent(html, 'og:url')).toBe('https://test.example.com/about/');
  });

  it('renders mobile nav toggle button', async () => {
    const path = resolve(WORK_DIR, 'dist', 'index.html');
    const html = await readFile(path, 'utf-8');
    expect(html).toContain('class="nav-toggle"');
    expect(html).toContain('aria-controls="site-nav"');
    expect(html).toContain('id="site-nav"');
  });
});
