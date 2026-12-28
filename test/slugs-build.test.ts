import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { resolve, join } from 'node:path';
import {
  appendFile,
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from '../src/build.js';
import { renderMessage } from '../src/messages.js';

// End-to-end check of ADR-019 slugs: transliteration, non-Latin URLs,
// slug-named image files (issue #4), and old slugs kept as aliases.

const FIXTURE_DIR = resolve(import.meta.dirname, 'fixtures', 'site');
const THEME_SRC = resolve(import.meta.dirname, '..', 'themes', 'editorial');

let siteDir: string;
let dist: string;
let warnings: readonly string[];

beforeAll(async () => {
  siteDir = await mkdtemp(join(tmpdir(), 'obscura-slugs-'));
  await cp(FIXTURE_DIR, siteDir, { recursive: true });
  await mkdir(resolve(siteDir, 'themes'), { recursive: true });
  await symlink(THEME_SRC, resolve(siteDir, 'themes', 'editorial'));

  const gallery = resolve(siteDir, 'site', 'content', 'photos', 'test-gallery');
  await cp(
    resolve(gallery, 'test-photo.jpg'),
    resolve(gallery, 'Köln Dom, 2024.jpg'),
  );
  await writeFile(
    resolve(gallery, 'Köln Dom, 2024.yaml'),
    [
      'title: Cathedral',
      // Older than test-photo, so auto-selection would pick test-photo as hero.
      'date: 2024-01-01',
      'location: Köln',
      'tags:',
      '  - 東京',
      '  - black & white',
      '  - black-white',
      '',
    ].join('\n'),
  );
  // A post and hero_image written before ADR-019 use the old slug "kln-dom-2024".
  await writeFile(
    resolve(siteDir, 'site', 'content', 'posts', 'old-slug.md'),
    '---\ntitle: Old Slug\ndate: 2024-07-02\ntags: []\n---\n\n{{< photo "test-gallery/kln-dom-2024" >}}\n',
  );
  // A post that writes the photo's file name instead of its slug (obscura-zvsy),
  // also one with "&", which Markdown escapes in the HTML
  await cp(
    resolve(gallery, 'test-photo.jpg'),
    resolve(gallery, 'Black & White.jpg'),
  );
  await writeFile(
    resolve(siteDir, 'site', 'content', 'posts', 'file-name.md'),
    '---\ntitle: File Name\ndate: 2024-07-03\ntags: []\n---\n\n{{< photo "test-gallery/Köln Dom, 2024.jpg" >}}\n\n{{< photo "Black & White.jpg" >}}\n',
  );
  // The gallery texts, the homepage text and a page embed photos too (obscura-xrzq)
  const card = 'Text.\n\n{{< photo "test-gallery/test-photo" >}}\n';
  await writeFile(resolve(gallery, 'index.md'), card);
  await writeFile(resolve(gallery, '..', 'index.md'), card);
  const pages = resolve(siteDir, 'site', 'content', 'pages');
  await writeFile(resolve(pages, 'index.md'), card);
  await writeFile(
    resolve(pages, 'shots.md'),
    `---\ntitle: Shots\n---\n\n${card}`,
  );
  await appendFile(
    resolve(siteDir, 'site', 'config', 'site.yaml'),
    'hero_image: test-gallery/kln-dom-2024\n',
  );

  const result = await build(siteDir);
  expect(result.success).toBe(true);
  warnings = result.messages.map(renderMessage);
  dist = resolve(siteDir, 'dist');
}, 60_000);

afterAll(async () => {
  await rm(siteDir, { recursive: true, force: true });
});

async function html(...path: string[]): Promise<string> {
  return readFile(resolve(dist, ...path), 'utf-8');
}

describe('build with non-ASCII names', () => {
  it('transliterates the photo slug for its page', () => {
    expect(
      existsSync(
        resolve(
          dist,
          'photography',
          'test-gallery',
          'koeln-dom-2024',
          'index.html',
        ),
      ),
    ).toBe(true);
  });

  it('names image files after the slug, without spaces or commas (#4)', async () => {
    const files = await readdir(
      resolve(dist, 'assets', 'images', 'test-gallery'),
    );
    expect(files).toContain('koeln-dom-2024-100w.webp');
    expect(files).toContain('koeln-dom-2024-thumb.webp');
    expect(files.filter((f) => /[\s,]|[^\x20-\x7E]/u.test(f))).toEqual([]);

    const page = await html('photography', 'test-gallery', 'index.html');
    expect(page).toContain(
      '/assets/images/test-gallery/koeln-dom-2024-100w.webp 100w',
    );
  });

  it('keeps non-Latin tags in the URL, percent-encoded in links', async () => {
    expect(existsSync(resolve(dist, 'tags', '東京', 'index.html'))).toBe(true);
    const page = await html(
      'photography',
      'test-gallery',
      'koeln-dom-2024',
      'index.html',
    );
    expect(page).toContain('href="/tags/%E6%9D%B1%E4%BA%AC/"');
  });

  it('writes only encoded URLs into the sitemap', async () => {
    const sitemap = await html('sitemap.xml');
    expect(sitemap).not.toMatch(/<loc>[^<]*[^\x20-\x7E][^<]*<\/loc>/u);
  });

  it('shows tag spellings that share a URL on one page, with a warning', async () => {
    const tagDirs = await readdir(resolve(dist, 'tags'));
    expect(tagDirs).toContain('black-white');
    expect(warnings).toContainEqual(
      expect.stringContaining('"black & white" and "black-white"'),
    );
  });

  it('resolves the old slug in a blog post, with a warning', async () => {
    const post = await html('blog', 'old-slug', 'index.html');
    expect(post).toContain('class="photo-card"');
    expect(post).toContain('/photography/test-gallery/koeln-dom-2024/');
    expect(post).not.toContain('photo not found');
    expect(warnings).toContainEqual(
      expect.stringContaining(
        '"test-gallery/kln-dom-2024" is outdated — use "test-gallery/koeln-dom-2024"',
      ),
    );
  });

  it('resolves a photo written as its file name in a blog post', async () => {
    const post = await html('blog', 'file-name', 'index.html');
    expect(post).toContain('class="photo-card"');
    expect(post).toContain('/photography/test-gallery/koeln-dom-2024/');
    expect(post).not.toContain('photo not found');
  });

  it('resolves a file name with "&" in a blog post', async () => {
    const post = await html('blog', 'file-name', 'index.html');
    expect(post).toContain('/photography/test-gallery/black-white/');
    expect(post).not.toContain('{{');
  });

  it.each([
    ['a gallery', 'photography/test-gallery/index.html'],
    ['the gallery overview', 'photography/index.html'],
    ['the homepage', 'index.html'],
    ['a page', 'shots/index.html'],
  ])('shows a photo card in the text of %s', async (_, path) => {
    const page = await html(path);
    expect(page).toMatch(
      /<div class="photo-card">\s*<a href="\/photography\/test-gallery\/test-photo\/">/u,
    );
    expect(page).not.toContain('{{');
  });

  it('resolves the old slug in hero_image', async () => {
    const home = await html('index.html');
    expect(home).toMatch(
      /class="hero__image"\s+src="[^"]*\/koeln-dom-2024-100w\.webp"/u,
    );
  });
});
