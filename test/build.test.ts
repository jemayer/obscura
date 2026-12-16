import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import {
  cp,
  rm,
  access,
  readFile,
  readdir,
  symlink,
  mkdir,
  appendFile,
  mkdtemp,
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
    const photoDir = resolve(WORK_DIR, 'site/content/photos/test-gallery');
    await appendFile(
      resolve(photoDir, 'test-photo.yaml'),
      '\ngps_lat: 0\ngps_lon: -86.1581\n',
    );
    await appendFile(
      resolve(WORK_DIR, 'site/config/site.yaml'),
      '\nmap_style: https://tiles.openfreemap.org/styles/liberty\nmap_zoom: 12.5\n',
    );
    await appendFile(
      resolve(WORK_DIR, 'site/content/posts/hello-world.md'),
      '\n\n{{< map "test-gallery/test-photo" "A & B <Park> *West*" >}}\n\n' +
        '{{< map "test-gallery/test-photo" "Second marker" >}}\n',
    );
    await appendFile(
      resolve(WORK_DIR, 'site/content/pages/about.md'),
      '\n\n{{< map "test-gallery/test-photo" "About marker" >}}\n\n' +
        '{{< map "test-gallery/missing-photo" "Missing marker" >}}\n\n' +
        '{{< map "post-assets/post-asset-01" "No GPS marker" >}}\n\n' +
        '```md\n{{< map "test-gallery/test-photo" "Example marker" >}}\n```\n',
    );
    // Symlink the real editorial theme (built-in themes stay at project root)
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
    expect(result.pageCount).toBeGreaterThan(0);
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
      /<time class="post-list__date" datetime="2024-06-20">\s*20 June 2024\s*<\/time>/u,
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

  it('renders independent maps in posts and pages with sidecar coordinates', async () => {
    const post = await readFile(
      resolve(WORK_DIR, 'dist/blog/hello-world/index.html'),
      'utf-8',
    );
    const page = await readFile(
      resolve(WORK_DIR, 'dist/about/index.html'),
      'utf-8',
    );
    const homepage = await readFile(
      resolve(WORK_DIR, 'dist/index.html'),
      'utf-8',
    );

    expect(post.match(/class="obscura-map"/g)).toHaveLength(2);
    expect(post.match(/dist\/maplibre-gl\.js"/g)).toHaveLength(1);
    expect(post).toContain(
      'data-location-name="A &amp; B &lt;Park&gt; *West*"',
    );
    expect(post).toContain(
      'data-map-style="https://tiles.openfreemap.org/styles/liberty"',
    );
    expect(post).toContain(
      'data-map-zoom="12.5" data-longitude="-86.1581" data-latitude="0"',
    );
    expect(page.match(/class="obscura-map"/g)).toHaveLength(1);
    expect(page).toContain('data-location-name="About marker"');
    expect(page).toMatch(
      /<div class="map-card">\s*<div class="map-card__image">\s*<div class="obscura-map"/,
    );
    expect(page).toMatch(
      /<\/div>\s*<div class="map-card__info">\s*<span class="map-card__title">Location: Test Photo<\/span>\s*<span class="map-card__meta">0\.000000, -86\.158100<\/span>/,
    );
    expect(page).toContain(
      '<!-- map photo not found: test-gallery/missing-photo -->',
    );
    expect(page).toContain(
      '<!-- map photo has no valid sidecar GPS coordinates: post-assets/post-asset-01 -->',
    );
    expect(page).toContain('Example marker');
    expect(homepage).not.toContain('maplibre-gl');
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
    expect(xml).toContain('<description>A test blog post</description>');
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

it('builds independent post collections and uses their URLs across the site', async () => {
  const dir = await mkdtemp(resolve(tmpdir(), 'obscura-collections-'));
  try {
    await cp(FIXTURE_DIR, dir, { recursive: true });
    await mkdir(resolve(dir, 'themes'), { recursive: true });
    await symlink(THEME_SRC, resolve(dir, 'themes/editorial'));
    const config = resolve(dir, 'site/config');
    const posts = resolve(dir, 'site/content/posts');
    await mkdir(resolve(posts, 'erlang'));
    await writeFile(
      resolve(config, 'site.yaml'),
      `
base_url: https://test.example.com/portfolio
navigation:
  - label: Indiana History
    url: posts:history
  - label: Erlang
    url: /notes/erlang/
`,
    );
    await writeFile(
      resolve(config, 'posts.yaml'),
      `
collections:
  history:
    title: Indiana History
    source: posts
    url: /history
  erlang:
    title: Erlang
    source: posts/erlang
    url: /notes/erlang/
`,
    );
    await writeFile(
      resolve(posts, 'newer.md'),
      '---\ntitle: Newer History\ndate: 2025-01-01\ntags: []\n---\n' +
        '{{< map "test-gallery/test-photo" "A & B <Park> *West*" >}}\n\n' +
        'A **walk** {{< photo "test-photo" >}} & [talk](https://example.org). ' +
        'word '.repeat(46) +
        'omitted',
    );
    await writeFile(
      resolve(posts, 'erlang/hello-world.md'),
      '---\ntitle: Erlang Hello\ndate: 2026-01-01\ntags: []\n---\n',
    );

    await build(dir);
    const output = (file: string) =>
      readFile(resolve(dir, 'dist', file), 'utf8');
    const history = await output('history/index.html');
    expect(history).toContain('<h1 class="page-title">Indiana History</h1>');
    expect(history).toContain('href="/portfolio/history/" aria-current="page"');
    expect(history).toContain('href="/portfolio/history/hello-world/"');
    expect(history).toContain('Newer History');
    expect(history.indexOf('Newer History')).toBeLessThan(
      history.indexOf('Hello World'),
    );
    expect(history).not.toContain('Erlang Hello');
    const erlang = await output('notes/erlang/hello-world/index.html');
    expect(erlang).toContain(
      'href="/portfolio/notes/erlang/" aria-current="page"',
    );
    expect(erlang).toContain(
      'https://test.example.com/portfolio/notes/erlang/hello-world/',
    );
    const feed = await output('feed.xml');
    expect(feed).toContain(
      '<description>A walk &amp; talk.' +
        ' word'.repeat(46) +
        '…</description>',
    );
    expect(feed).toContain(
      'https://test.example.com/portfolio/history/hello-world/',
    );
    expect(feed).toContain(
      'https://test.example.com/portfolio/notes/erlang/hello-world/',
    );
    expect(feed.indexOf('Erlang Hello')).toBeLessThan(
      feed.indexOf('Newer History'),
    );
    expect(await output('sitemap.xml')).toContain(
      '<loc>https://test.example.com/portfolio/notes/erlang/</loc>',
    );
    const photo = await output(
      'photography/test-gallery/test-photo/index.html',
    );
    expect(photo).toContain('href="/portfolio/history/hello-world/"');
    expect(photo).not.toContain('/notes/erlang/hello-world/');
    await expect(access(resolve(dir, 'dist/blog'))).rejects.toMatchObject({
      code: 'ENOENT',
    });

    const postsConfig = resolve(config, 'posts.yaml');
    const validConfig = await readFile(postsConfig, 'utf8');
    await writeFile(
      postsConfig,
      validConfig.replace('url: /history', 'url: /about'),
    );
    await expect(build(dir)).rejects.toThrow(
      /Output path "\/about\/" .*page "about"/,
    );
    expect(await output('history/index.html')).toBe(history);

    await writeFile(
      postsConfig,
      validConfig.replace('source: posts/erlang', 'source: missing'),
    );
    await expect(build(dir)).rejects.toThrow(/ENOENT.*content\/missing/);

    await writeFile(
      postsConfig,
      validConfig.replace('  history:', '  renamed:'),
    );
    await expect(build(dir)).rejects.toThrow(
      /post collection "history" not found/,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
