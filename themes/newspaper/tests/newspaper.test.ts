/**
 * Newspaper-specific behaviour: the parts of the theme that are logic, not
 * looks (picture spreads, captions, headlines, reading time, editions). The
 * theme contract every theme must meet lives in the core's
 * test/theme-contract.test.ts (see ADR-020).
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import {
  appendFile,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import { resolve } from 'node:path';
import type { CheerioAPI } from 'cheerio';
import sharp from 'sharp';
import { stringify as stringifyYaml } from 'yaml';
import { loadTheme } from '../../../src/theme.js';
import {
  buildFixtureWithTheme,
  contrast,
  type FixtureBuild,
  type FixtureBuildOptions,
  page,
  removeWorkDir,
  themeCss,
  blend,
  themeDir,
} from '../../../test/helpers/themes.js';
import { openLightbox } from '../../../test/helpers/lightbox.js';

const THEMES_DIR = resolve(import.meta.dirname, '..', '..');

const workDirs: string[] = [];

async function buildNp(
  options: FixtureBuildOptions = {},
): Promise<FixtureBuild> {
  const site = await buildFixtureWithTheme('newspaper', options);
  workDirs.push(site.workDir);
  return site;
}

interface TestPhoto {
  readonly w: number;
  readonly h: number;
  /** A number, like a year, is what YAML makes of `title: 1984` */
  readonly title?: string | number;
  readonly location?: string;
  /** YYYY-MM-DD */
  readonly date?: string;
  readonly photographer?: string;
  readonly tags?: readonly string[];
}

const W = { w: 600, h: 400 } as const;
const U = { w: 400, h: 600 } as const;
const SQ = { w: 500, h: 500 } as const;

/**
 * Add a listed gallery with one generated JPEG per entry (p01.jpg, …), each
 * with a sidecar holding only the fields given.
 */
async function addGallery(
  workDir: string,
  slug: string,
  photos: readonly TestPhoto[],
  layout?: 'grid' | 'masonry',
): Promise<void> {
  const dir = resolve(workDir, 'site', 'content', 'photos', slug);
  await mkdir(dir, { recursive: true });
  let i = 0;
  for (const p of photos) {
    i += 1;
    const name = `p${String(i).padStart(2, '0')}`;
    await sharp({
      create: {
        width: p.w,
        height: p.h,
        channels: 3,
        background: { r: 40 * (i % 6), g: 90, b: 140 },
      },
    })
      .jpeg()
      .toFile(resolve(dir, `${name}.jpg`));
    const sidecar: Record<string, string | number | readonly string[]> = {};
    if (p.title !== undefined) sidecar['title'] = p.title;
    if (p.location !== undefined) sidecar['location'] = p.location;
    if (p.tags !== undefined) sidecar['tags'] = p.tags;
    if (p.date !== undefined) sidecar['date'] = p.date;
    if (p.photographer !== undefined) {
      sidecar['photographer'] = p.photographer;
    }
    await writeFile(resolve(dir, `${name}.yaml`), stringifyYaml(sidecar));
  }
  await appendFile(
    resolve(workDir, 'site', 'config', 'galleries.yaml'),
    `  - slug: ${slug}\n    title: Gallery ${slug}\n    listed: true\n` +
      (layout ? `    layout: ${layout}\n` : ''),
  );
}

const CAPTION_CASES: readonly (readonly [TestPhoto, string])[] = [
  [
    { ...W, title: 'Harbour', location: 'Montreal', date: '2024-08-24' },
    'Harbour. Montreal, 24 August 2024.',
  ],
  [
    { ...W, location: 'Montreal', date: '2024-08-24' },
    'Montreal, 24 August 2024.',
  ],
  [{ ...W, location: 'Montreal' }, 'Montreal.'],
  [{ ...W, date: '2024-08-24' }, '24 August 2024.'],
  [{ ...W }, 'Untitled.'],
  [{ ...W, title: 'Hamburg?' }, 'Hamburg?'],
  [{ ...W, title: 'Hamburg?', location: 'Altona' }, 'Hamburg? Altona.'],
  [{ ...W, title: 1984 }, '1984.'],
];

/** Delete every photo and every post of a work copy. */
async function removePhotosAndPosts(workDir: string): Promise<void> {
  const photos = resolve(workDir, 'site', 'content', 'photos');
  for (const g of await readdir(photos)) {
    for (const f of await readdir(resolve(photos, g))) {
      await rm(resolve(photos, g, f));
    }
  }
  const posts = resolve(workDir, 'site', 'content', 'posts');
  for (const f of await readdir(posts)) await rm(resolve(posts, f));
}

/** Add a post to a work copy. */
async function addPost(
  workDir: string,
  slug: string,
  date: string,
  body: string,
  tags: readonly string[] = [],
): Promise<void> {
  const tagLines = tags.length > 0 ? `tags: [${tags.join(', ')}]\n` : '';
  await writeFile(
    resolve(workDir, 'site', 'content', 'posts', `${slug}.md`),
    `---\ntitle: Post ${slug}\ndate: ${date}\nsummary: About ${slug}\n${tagLines}---\n\n${body}\n`,
  );
}

/** One site with every gallery the tests need, built once. */
let site: FixtureBuild;

beforeAll(async () => {
  site = await buildNp({
    prepare: async (workDir) => {
      await addGallery(workDir, 'six-wide', Array(6).fill(W));
      await addGallery(workDir, 'mixed', [U, U, W, W, W, W]);
      await addGallery(workDir, 'squares', Array(6).fill(SQ));
      await addGallery(workDir, 'seven', Array(7).fill(W));
      await addGallery(workDir, 'five', Array(5).fill(W));
      await addGallery(workDir, 'one', [U]);
      await addGallery(workDir, 'twelve', Array(12).fill(W));
      await addGallery(workDir, 'grid', Array(6).fill(W), 'grid');
      await addGallery(
        workDir,
        'captions',
        CAPTION_CASES.map(([p]) => p),
      );
      await addGallery(workDir, 'dated', [
        { ...W, date: '2023-05-01', photographer: 'A. Weber' },
        { ...W, date: '2026-01-02', photographer: 'A. Weber' },
        { ...W },
      ]);
      await addGallery(workDir, 'undated', [
        { ...W, tags: ['Zebra', 'Ärger'] },
        { ...W, tags: ['apple', 'Öl'] },
      ]);
      await addPost(workDir, 'long', '2023-01-01', 'word '.repeat(450));
      // "test" is also a photo tag (it has a page), "only posts" is not
      await addPost(workDir, 'empty', '2023-01-02', '', ['test', 'only posts']);
      await addPost(
        workDir,
        'epigraph',
        '2023-01-03',
        '> Words at the start.\n\nThe text.\n\n> A pull quote.',
      );
    },
  });
}, 120_000);

afterAll(async () => {
  await Promise.all(workDirs.map((d) => removeWorkDir(d)));
});

/** The --np-* colour tokens of the first block opened by `head`. */
function tokens(css: string, head: string): Record<string, string> {
  const start = css.indexOf(head);
  expect(start, head).toBeGreaterThanOrEqual(0);
  const block = css.slice(start, css.indexOf('}', start));
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--np-([\w-]+):\s*(#[0-9a-f]{6})/giu)) {
    out[m[1] ?? ''] = (m[2] ?? '').toLowerCase();
  }
  return out;
}

describe('newspaper theme', () => {
  it('loads as a built-in theme', async () => {
    const theme = await loadTheme([THEMES_DIR], 'newspaper');
    expect(theme.manifest.name).toBe('newspaper');
  });

  it('bundles its fonts with relative URLs', async () => {
    const css = await readFile(
      resolve(site.distDir, 'assets', 'theme', 'css', 'fonts.css'),
      'utf-8',
    );
    const urls = [...css.matchAll(/url\('([^']+)'\)/gu)].map((m) => m[1]);
    expect(urls.length).toBe(4);
    for (const u of urls) {
      expect(u).toMatch(/^\.\.\/fonts\/.+\.woff2$/u);
      expect(
        existsSync(resolve(site.distDir, 'assets', 'theme', 'css', u ?? '')),
      ).toBe(true);
    }
  });

  it('offers the Late Edition: a toggle and the stored choice applied before paint', async () => {
    const $ = await page(site, 'index.html');
    expect($('button.theme-toggle').length).toBe(1);
    expect($('head script').text()).toContain("localStorage.getItem('theme')");
  });

  it('keeps text readable on its paper in both editions (WCAG AA)', async () => {
    const css = await themeCss(site);
    for (const head of [':root {', ':root[data-theme="dark"] {']) {
      const t = tokens(css, head);
      for (const paper of ['paper', 'paper-2']) {
        for (const text of ['ink', 'dim', 'red', 'standfirst']) {
          const ratio = contrast(t[text] ?? '', t[paper] ?? '');
          expect(ratio, `${head} ${text} on ${paper}`).toBeGreaterThanOrEqual(
            4.5,
          );
        }
      }
    }
  });

  describe('picture spreads', () => {
    /** Photos per row, for the spread at `i`. */
    const rows = ($: CheerioAPI, i: number): number[] =>
      $('.np-spread')
        .eq(i)
        .find('.np-spread__row')
        .map((_, r) => $(r).find('a.gallery-item').length)
        .get();

    const gallery = (slug: string): Promise<CheerioAPI> =>
      page(site, `photography/${slug}/index.html`);

    it('splits a block 2 + 4 unless two of its first three photos are upright', async () => {
      expect(rows(await gallery('six-wide'), 0)).toEqual([2, 4]);
      expect(rows(await gallery('mixed'), 0)).toEqual([3, 3]);
    });

    it('counts a square photo as wide', async () => {
      expect(rows(await gallery('squares'), 0)).toEqual([2, 4]);
    });

    it('ends with a short block: 1–3 photos one row, 4–5 two plus the rest', async () => {
      const seven = await gallery('seven');
      expect(seven('.np-spread').length).toBe(2);
      expect(rows(seven, 1)).toEqual([1]);
      expect(rows(await gallery('five'), 0)).toEqual([2, 3]);
      expect(rows(await gallery('one'), 0)).toEqual([1]);
    });

    it('makes no empty spread when the count is a multiple of six', async () => {
      const $ = await gallery('twelve');
      expect($('.np-spread').length).toBe(2);
      expect($('.np-spread__head').length).toBe(1);
      expect($('.np-spread__head').text()).toContain('Pictures 7–12');
      expect($('.np-spread__head').text()).toContain(
        'Gallery twelve, continued',
      );
    });

    it('heads a spread of one photo "Picture n"', async () => {
      const $ = await gallery('seven');
      expect($('.np-spread__head').text()).toContain('Picture 7');
      expect($('.np-spread__head').text()).not.toContain('Pictures');
    });

    it('numbers photos 1 … n across spreads, in the photos and the captions', async () => {
      const $ = await gallery('seven');
      expect(
        $('.np-pic__no')
          .map((_, e) => $(e).text().trim())
          .get(),
      ).toEqual(['1', '2', '3', '4', '5', '6', '7']);
      expect($('ol.np-captions').length).toBe(2);
      expect($('ol.np-captions').eq(1).attr('start')).toBe('7');
    });

    it('gives each photo its aspect ratio as flex share', async () => {
      const $ = await gallery('mixed');
      const ratios = $('a.np-pic')
        .map((_, e) =>
          Number(/--np-r:\s*([\d.]+)/u.exec($(e).attr('style') ?? '')?.[1]),
        )
        .get();
      expect(ratios[0]).toBeCloseTo(400 / 600, 2);
      expect(ratios[2]).toBeCloseTo(600 / 400, 2);
    });

    it('keeps the lightbox markup', async () => {
      const $ = await gallery('six-wide');
      expect(
        $('.gallery-grid[data-lightbox-fields] a.gallery-item').length,
      ).toBe(6);
      expect($('a.gallery-item').first().attr('data-pswp-src')).toBeTruthy();
    });

    it('ignores the gallery layout setting', async () => {
      const a = await gallery('six-wide');
      const b = await gallery('grid');
      expect(b('.layout-toggle, .layout-btn').length).toBe(0);
      expect(rows(b, 0)).toEqual(rows(a, 0));
    });
  });

  describe('gallery page', () => {
    const gallery = (slug: string): Promise<CheerioAPI> =>
      page(site, `photography/${slug}/index.html`);

    it('shows count and years in the section line', async () => {
      expect((await gallery('dated'))('.np-section-line').text()).toMatch(
        /3 photos · 2023–2026/u,
      );
      expect((await gallery('one'))('.np-section-line').text()).toMatch(
        /1 photo\b/u,
      );
      expect((await gallery('undated'))('.np-section-line').text()).not.toMatch(
        /\d{4}/u,
      );
    });

    it('credits the distinct photographers once, or not at all', async () => {
      expect((await gallery('dated'))('.np-credit').text().trim()).toBe(
        'Photos: A. Weber',
      );
      expect((await gallery('undated'))('.np-credit').length).toBe(0);
    });

    it('numbers listed galleries as pages and links their neighbours', async () => {
      // Listed order: test-gallery, six-wide, mixed, …, undated
      const $ = await gallery('six-wide');
      expect($('.np-section-line').text()).toContain('Page 2');
      expect($('a[rel=prev]').text()).toContain('Page 1: Test Gallery');
      expect($('a[rel=next]').text()).toContain(
        'Continued on page 3: Gallery mixed',
      );
      expect((await gallery('test-gallery'))('a[rel=prev]').length).toBe(0);
      expect((await gallery('undated'))('a[rel=next]').length).toBe(0);
    });
  });

  describe('photo page', () => {
    // captions gallery: p01 titled "Harbour"; p02 Montreal, 2024-08-24;
    // p05 nothing at all
    const photo = (slug: string): Promise<CheerioAPI> =>
      page(site, `photography/captions/${slug}/index.html`);

    it('uses the title as headline, with the recovery class', async () => {
      const $ = await photo('p01');
      expect($('h1.photo-detail__title').text().trim()).toBe('Harbour');
    });

    it('heads an untitled photo with place and date, without the title class', async () => {
      const $ = await photo('p02');
      expect($('.photo-detail__title').length).toBe(0);
      expect($('h1').first().text().trim()).toBe('Montreal, 24 August 2024');
    });

    it('heads a photo with neither title, place nor date "Untitled"', async () => {
      const $ = await photo('p05');
      expect($('.photo-detail__title').length).toBe(0);
      expect($('h1').first().text().trim()).toBe('Untitled');
    });

    it('calls the metadata table the Picture desk', async () => {
      const $ = await page(
        site,
        'photography/test-gallery/test-photo/index.html',
      );
      expect($('.np-desk__head').text()).toContain('Picture desk');
      expect($('.np-desk .photo-meta__label').length).toBeGreaterThan(0);
    });
  });

  describe('front page', () => {
    it('sets the journal under the lead photo, the contents beside them', async () => {
      // The contents column runs long; the journal under the lead keeps
      // the lead column from ending in a gap
      const $ = await page(site, 'index.html');
      const main = $('.np-front__main');
      expect(main.children('.np-lead').length).toBe(1);
      expect(main.children('.np-journal-teaser').length).toBe(1);
      expect($('.np-front__side .np-journal-teaser').length).toBe(0);
      expect($('.np-front__side .np-front__contents').length).toBe(1);
    });

    it('prints the masthead with issue number and both edition labels', async () => {
      const $ = await page(site, 'index.html');
      expect($('.np-masthead').text()).toContain('Test Site');
      expect($('.np-dateline').text()).toMatch(/No\. \d{2}\/\d{4}/u);
      expect($('.np-dateline').text()).toContain('Photography Edition');
      expect($('.np-dateline').text()).toContain('Late Edition');
    });

    it('leads with the hero photo, linked to its page', async () => {
      const $ = await page(site, 'index.html');
      expect($('.np-lead a img.hero__image').length).toBe(1);
    });

    it('lists the listed galleries with photo counts in "In this edition"', async () => {
      const $ = await page(site, 'index.html');
      expect($('.np-contents li').first().text()).toMatch(
        /Test Gallery[\s\S]*1 photo/u,
      );
      expect($('.np-contents li').length).toBe(12);
    });

    it('shows the latest pictures with caption lines, without the lead photo', async () => {
      const $ = await page(site, 'index.html');
      const hero = $('.np-lead img.hero__image').attr('src');
      expect($('.np-latest a.gallery-item').length).toBeGreaterThan(0);
      expect($(`.np-latest img[src="${hero ?? ''}"]`).length).toBe(0);
      expect($('.np-latest .np-cap').length).toBe(
        $('.np-latest a.gallery-item').length,
      );
    });

    it('prints no empty boxes without photos and without posts', async () => {
      const bare = await buildNp({ prepare: removePhotosAndPosts });
      const $ = await page(bare, 'index.html');
      expect($('.np-lead, .np-journal-teaser, .np-latest').length).toBe(0);
      expect(
        $('h1, h2, h3').filter((_, e) => $(e).text().trim() === '').length,
      ).toBe(0);
    });
  });

  describe('journal', () => {
    it('estimates reading time at 200 words a minute, rounded up, at least 1', async () => {
      const long = await page(site, 'blog/long/index.html');
      expect(long('.np-reading-time').first().text().trim()).toBe('3 min read');
      const empty = await page(site, 'blog/empty/index.html');
      expect(empty('.np-reading-time').first().text().trim()).toBe(
        '1 min read',
      );
    });

    it('leads the journal with the newest post and its first photo', async () => {
      const $ = await page(site, 'blog/index.html');
      expect($('.np-lead-story h2').text()).toContain('Hello World');
      expect($('.np-lead-story img').length).toBe(1);
      expect($('.np-lead-story .np-reading-time').length).toBe(1);
    });

    it('keeps the photo row of an older post without a photo', async () => {
      const $ = await page(site, 'blog/index.html');
      expect($('.np-teaser').length).toBe(3);
      expect($('.np-teaser .np-teaser__photo').length).toBe(3);
      expect($('.np-teaser .np-teaser__photo img').length).toBe(0);
    });

    it('links a post tag only when it has a tag page', async () => {
      const $ = await page(site, 'blog/empty/index.html');
      const tags = $('.np-post__side .tag');
      expect(tags.length).toBe(2);
      const test = tags.filter((_, el) => $(el).text() === 'test');
      expect(test.is('a')).toBe(true);
      expect(test.attr('href')).toBe('/tags/test/');
      const only = tags.filter((_, el) => $(el).text() === 'only posts');
      expect(only.is('a')).toBe(false);
      expect(only.attr('href')).toBeUndefined();
    });

    it('marks a post that opens with a quote, for the epigraph style', async () => {
      const $ = await page(site, 'blog/epigraph/index.html');
      expect($('.post-body > blockquote:first-child').length).toBe(1);
      expect($('.post-body > blockquote').length).toBe(2);
    });
  });

  describe('other pages', () => {
    it('justifies the italic lead and pull quotes like the text', async () => {
      const css = await themeCss(site);
      expect(css).not.toMatch(/p:first-of-type\s*\{[^}]*text-align:\s*start/u);
      expect(css).toMatch(/blockquote[^{]*\{[^}]*text-align:\s*justify/u);
    });

    it('sets simple pages in one reading column, like a post', async () => {
      // Columns broke around photos and left holes (About, Contact)
      const css = await themeCss(site);
      expect(css).not.toMatch(/\.np-simple[^{]*\{[^}]*\bcolumns:/u);
      expect(css).toMatch(
        /\.np-simple \.page-body\s*\{[^}]*max-width:\s*38em/u,
      );
    });

    it('lets post photos break out evenly, clear of the facts column', async () => {
      // The facts column sits 3rem to the right of the text; a 4rem
      // breakout on both sides ran under its rule from 80em on
      const css = await themeCss(site);
      const wide = css.slice(css.indexOf('@media (min-width: 80em)'));
      expect(wide).toMatch(
        /\.np-post \.post-body \.photo-card\s*\{[^}]*margin-inline:\s*-1\.5rem;/u,
      );
    });

    it('shows tag and place pages as picture spreads', async () => {
      const $ = await page(site, 'tags/test/index.html');
      expect($('.np-kicker').first().text().trim()).toBe('Tag');
      expect($('.np-spread a.gallery-item').length).toBeGreaterThan(0);
      const index = await page(site, 'locations/index.html');
      const href = index('.np-index a').first().attr('href') ?? '';
      const slug = /\/locations\/([^/]+)\//u.exec(href)?.[1] ?? '';
      expect(slug).not.toBe('');
      const place = await page(site, `locations/${slug}/index.html`);
      expect(place('.np-kicker').first().text().trim()).toBe('Place');
      expect(place('.np-spread a.gallery-item').length).toBeGreaterThan(0);
    });

    it('sets tag and place names with a capital at the start of every word', async () => {
      const tag = await page(site, 'tags/test/index.html');
      expect(tag('h1.np-name').text().trim()).toBe('test');
      const index = await page(site, 'tags/index.html');
      expect(index('.np-index__entry a.np-name').length).toBeGreaterThan(0);
      const css = await themeCss(site);
      expect(css).toMatch(/\.np-name\s*\{[^}]*text-transform:\s*capitalize/u);
    });

    it('sorts umlauts with their base letter, one heading per letter', async () => {
      const $ = await page(site, 'tags/index.html');
      const names = $('.np-index__entry a')
        .map((_, a) => $(a).text().trim())
        .get();
      expect(names.indexOf('ärger')).toBeLessThan(names.indexOf('zebra'));
      expect(names.indexOf('öl')).toBeLessThan(names.indexOf('test'));
      const letters = $('.np-index__letter')
        .map((_, h) => $(h).text().trim())
        .get();
      expect(new Set(letters).size).toBe(letters.length);
      expect(letters).toEqual([...letters].sort());
    });

    it('keeps every letter heading in one piece with its first entry', async () => {
      // Columns never split a list item, in every browser; a rule asking
      // them not to break after a heading is ignored by Safari.
      const $ = await page(site, 'tags/index.html');
      const letters = $('.np-index__letter');
      expect(letters.length).toBeGreaterThan(0);
      letters.each((_, h) => {
        const item = $(h).parent();
        expect(item.is('li.np-index__entry')).toBe(true);
        expect(item.find('a').length).toBe(1);
      });
    });

    it('indexes tags alphabetically under letter headings with counts', async () => {
      const $ = await page(site, 'tags/index.html');
      expect($('.np-index__letter').first().text().trim()).toMatch(/^[A-Z#]$/u);
      expect($('.np-index__count').first().text().trim()).toMatch(/^\d+$/u);
    });

    it('lists the galleries as articles with cover, headline and count', async () => {
      const $ = await page(site, 'photography/index.html');
      const first = $('.np-gallery-card').first();
      expect(first.find('img').length).toBe(1);
      expect(first.find('h2').text().trim()).toBe('Test Gallery');
      expect(first.find('.np-gallery-card__desc').text().trim()).toBe(
        'A gallery for testing',
      );
      expect(first.text()).toContain('1 photo');
    });

    it('prints the 404 as a correction', async () => {
      const $ = await page(site, '404.html');
      expect($('.np-kicker').text()).toContain('Correction');
      expect($('h1').text()).toContain('This page does not exist');
      expect($('main a').length).toBeGreaterThan(0);
    });
  });

  describe('footer', () => {
    it('prints the site licence after the copyright', async () => {
      const $ = await page(site, 'index.html');
      expect($('.np-footer__copy').text().replace(/\s+/gu, ' ').trim()).toBe(
        `© ${String(new Date().getFullYear())} Test Site · All rights reserved`,
      );
    });

    describe('with licence, photographer and social links', () => {
      let cc: FixtureBuild;
      beforeAll(async () => {
        cc = await buildNp({
          prepare: async (workDir) => {
            const file = resolve(workDir, 'site', 'config', 'site.yaml');
            await writeFile(
              file,
              `${await readFile(file, 'utf8')}\nlicense: CC-BY-4.0\n` +
                'default_photographer: A. Weber\n' +
                'social_links:\n' +
                '  - platform: instagram\n    url: https://example.com/a\n' +
                '  - platform: github\n    url: https://example.com/b\n',
            );
          },
        });
      }, 60_000);

      it('links a Creative Commons licence to its text', async () => {
        const a = (await page(cc, 'index.html'))('.np-footer__copy a');
        expect(a.text()).toBe('CC BY 4.0');
        expect(a.attr('href')).toBe(
          'https://creativecommons.org/licenses/by/4.0/',
        );
        expect(a.attr('rel')).toBe('license');
      });

      it('sets credit and copyright on one line, the icons last', async () => {
        const $ = await page(cc, 'index.html');
        const imprint = $('.np-footer__imprint');
        expect(imprint.find('.site-credit').text().trim()).toBe(
          'Photography by A. Weber',
        );
        expect(imprint.find('.np-footer__copy').length).toBe(1);
        expect($('.np-footer').children().last().is('.social-links')).toBe(
          true,
        );
        expect($('.np-footer .social-links a').length).toBe(2);
      });
    });

    it('centres the footer', async () => {
      const css = await themeCss(site);
      expect(css).toMatch(/\.np-footer\s*\{[^}]*text-align:\s*center/u);
    });
  });

  describe('tagline and gallery text', () => {
    let tl: FixtureBuild;
    beforeAll(async () => {
      tl = await buildNp({
        prepare: async (workDir) => {
          const file = resolve(workDir, 'site', 'config', 'site.yaml');
          await writeFile(
            file,
            `${await readFile(file, 'utf8')}\nsubtitle: Pictures of the harbour\n`,
          );
          await writeFile(
            resolve(
              workDir,
              'site',
              'content',
              'photos',
              'test-gallery',
              'index.md',
            ),
            'The long story of this gallery.\n',
          );
        },
      });
    }, 60_000);

    it('sets the site subtitle under the masthead as its tagline', async () => {
      const $ = await page(tl, 'index.html');
      expect($('.np-masthead .hero__subtitle').text().trim()).toBe(
        'Pictures of the harbour',
      );
      expect($('.np-lead').text()).not.toContain('Pictures of the harbour');
    });

    it("gives the lead the hero photo's caption as standfirst", async () => {
      const $ = await page(tl, 'index.html');
      expect($('.np-lead .np-standfirst').text().trim()).toBe(
        'A photo for testing',
      );
    });

    it('shows a gallery text once: index.md instead of the description', async () => {
      const $ = await page(tl, 'photography/test-gallery/index.html');
      expect($('.gallery-content').text()).toContain(
        'The long story of this gallery.',
      );
      expect($('.page-subtitle').length).toBe(0);
      const plain = await page(site, 'photography/test-gallery/index.html');
      expect(plain('.page-subtitle').text().trim()).toBe(
        'A gallery for testing',
      );
    });
  });

  describe('captions', () => {
    it.each(CAPTION_CASES)('%o reads "%s"', async (_photo, expected) => {
      const $ = await page(site, 'photography/captions/index.html');
      const texts = $('ol.np-captions li')
        .map((_, e) => $(e).text().replace(/\s+/gu, ' ').trim())
        .get();
      expect(texts, JSON.stringify(texts)).toContain(expected);
    });
  });
});

describe('tags without a page', () => {
  it('mute the tag box in the dim ink, without a hover', () => {
    const css = readFileSync(
      resolve(import.meta.dirname, '../assets/css/style.css'),
      'utf8',
    );
    const rule = /\.tag--no-page\s*\{([^}]*)\}/u.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/(?:^|[\s;])color:\s*var\(--np-dim\)/u);
    expect(rule).toMatch(/border-color:\s*var\(--np-dim\)/u);
    expect(css).not.toMatch(/\.tag--no-page[^{]*:hover/u);
  });
});

// A hidden photo (listed: false, obscura-cgf1) isn't in its gallery's list,
// so its page has no "Picture N of M"; the others count without it.
describe('newspaper: hidden photos', () => {
  let site: FixtureBuild;

  beforeAll(async () => {
    site = await buildNp({
      prepare: async (workDir) => {
        const gallery = resolve(workDir, 'site/content/photos/test-gallery');
        await writeFile(
          resolve(gallery, 'hidden-photo.jpg'),
          await readFile(resolve(gallery, 'test-photo.jpg')),
        );
        await writeFile(
          resolve(gallery, 'hidden-photo.yaml'),
          'title: Hidden\ndate: 2024-06-16\nlisted: false\n',
        );
      },
    });
  }, 60_000);

  it('shows no "Picture N of M" on a hidden photo\'s page', async () => {
    const hidden = await page(
      site,
      'photography/test-gallery/hidden-photo/index.html',
    );
    expect(hidden('.np-section-line__facts').length).toBe(0);
    const listed = await page(
      site,
      'photography/test-gallery/test-photo/index.html',
    );
    expect(listed('.np-section-line__facts').text()).toContain(
      'Picture 1 of 1',
    );
  });
});

describe('newspaper lightbox caption', () => {
  it('ends the line of data with the licence, like one more item', async () => {
    const { parts, show } = await openLightbox('newspaper', [
      { title: 'Rain', alt: '', date: '2024', license: 'all-rights-reserved' },
      { title: 'Snow', alt: '', date: '2025', license: 'CC-BY-4.0' },
      { title: 'Fog', alt: '', license: 'CC0-1.0' },
    ]);
    const line = (): string =>
      /<span class="pswp-caption__meta">(.*)<\/span>/u.exec(
        parts.find((el) => el.className.includes('pswp-caption'))?.innerHTML ??
          '',
      )?.[1] ?? '';
    expect(line()).toBe('2024 &middot; \u00A9 All Rights Reserved');
    // a Creative Commons licence links to its text
    show(1);
    expect(line()).toMatch(
      /^2025 &middot; <a class="pswp-caption__license" href="https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/"[^>]*>CC BY 4\.0<\/a>$/u,
    );
    // no dot before the first item
    show(2);
    expect(line()).toMatch(/^<a /u);
  });

  it('has one line for every photo, on phones two', async () => {
    const photo = {
      title: 'Rain',
      alt: '',
      location: 'Berlin',
      camera: 'Leica',
      date: '2024',
      license: 'CC0-1.0',
    };
    const data = async (isPhone: boolean, width: number): Promise<string> => {
      const { parts } = await openLightbox('newspaper', [photo], {
        isPhone,
        width,
      });
      const caption = parts.find((el) => el.className.includes('pswp-caption'));
      return (
        /<span class="pswp-caption__meta">(.*)<\/span>/u
          .exec(caption?.innerHTML ?? '')?.[1]
          ?.replace(/<[^>]*>/gu, '')
          .replaceAll(' &middot; ', ', ') ?? ''
      );
    };
    // One line with the title: the least important data goes first
    expect(await data(false, 99)).toBe('Berlin, Leica, 2024, CC0 1.0');
    expect(await data(false, 28)).toBe('Berlin, 2024, CC0 1.0');
    expect(await data(false, 21)).toBe('Berlin, CC0 1.0');
    expect(await data(false, 12)).toBe('Berlin');
    expect(await data(false, 5)).toBe('');
    // Phones: a line of its own, without the camera; the place always stays
    expect(await data(true, 99)).toBe('Berlin, 2024, CC0 1.0');
    expect(await data(true, 20)).toBe('Berlin, CC0 1.0');
    expect(await data(true, 2)).toBe('Berlin');

    const css = readFileSync(
      resolve(themeDir('newspaper'), 'assets', 'css', 'lightbox.css'),
      'utf-8',
    );
    expect(css).toMatch(/\.pswp-caption \{[^}]*white-space:\s*nowrap/u);
    expect(css).not.toMatch(/flex-wrap:\s*wrap/u);
    // the second line is there even without data
    expect(css).toMatch(/grid-template-rows:\s*auto minmax\(1\.25rem, auto\)/u);
  });

  it('can be read on the lightest photo, the licence too', () => {
    const css = readFileSync(
      resolve(themeDir('newspaper'), 'assets', 'css', 'lightbox.css'),
      'utf-8',
    );
    const last = (selector: string, property: string): string =>
      [...css.matchAll(/([^{}]+)\{([^{}]*)\}/gu)]
        .filter(([, head = '']) =>
          head
            .replace(/\/\*[\s\S]*?\*\//gu, '')
            .split(',')
            .some((part) => part.trim() === selector),
        )
        .map(
          ([, , body = '']) =>
            new RegExp(`(?:^|[;\\s])${property}:\\s*([^;]+);`, 'u').exec(
              body,
            )?.[1],
        )
        .filter((value) => value !== undefined)
        .pop() ?? '';
    const bar = blend(last('.pswp-caption', 'background'), '#ffffff');
    for (const text of ['.pswp-caption__meta', '.pswp-caption__link']) {
      const ratio = contrast(blend(last(text, 'color'), bar), bar);
      expect(ratio, text).toBeGreaterThanOrEqual(4.5);
    }
    // the licence has the colour of the line it stands in
    expect(last('.pswp-caption__license', 'color')).toBe('inherit');
  });
});
