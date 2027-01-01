/**
 * Kiezkicker-specific behaviour: the parts of the theme that are logic, not
 * looks. The theme contract every theme must meet lives in the core's
 * test/theme-contract.test.ts (see ADR-020).
 */
import { describe, it, expect, afterAll, afterEach, vi } from 'vitest';
import { appendFile, cp, readdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { resolve } from 'node:path';
import * as cheerio from 'cheerio';
import { loadTheme } from '../../../src/theme.js';
import {
  buildFixtureWithTheme,
  mediaBlocks,
  outsideMedia,
  page,
  removeWorkDir,
  themeCss as kkCss,
  type FixtureBuild,
  type FixtureBuildOptions,
} from '../../../test/helpers/themes.js';

const THEMES_DIR = resolve(import.meta.dirname, '..', '..');

const workDirs: string[] = [];

async function buildKk(
  options: FixtureBuildOptions = {},
): Promise<FixtureBuild> {
  const site = await buildFixtureWithTheme('kiezkicker', options);
  workDirs.push(site.workDir);
  return site;
}

const PHONE_HEAD = '@media (max-width: 47.999em) {';

/** Every phone block (below 48em) of the comment-stripped CSS, joined. */
const phoneCss = (css: string): string => mediaBlocks(css, PHONE_HEAD);

/** The comment-stripped CSS without its phone blocks. */
const outsidePhone = (css: string): string => outsideMedia(css, PHONE_HEAD);

afterAll(async () => {
  await Promise.all(workDirs.map((d) => removeWorkDir(d)));
});

const photosDir = (workDir: string): string =>
  resolve(workDir, 'site', 'content', 'photos');

/** Add a listed gallery holding one copy of the fixture's test photo. */
async function addGallery(workDir: string, slug: string): Promise<void> {
  const src = resolve(photosDir(workDir), 'test-gallery');
  const dest = resolve(photosDir(workDir), slug);
  await cp(resolve(src, 'test-photo.jpg'), resolve(dest, `${slug}-photo.jpg`));
  await cp(
    resolve(src, 'test-photo.yaml'),
    resolve(dest, `${slug}-photo.yaml`),
  );
  await appendFile(
    resolve(workDir, 'site', 'config', 'galleries.yaml'),
    `  - slug: ${slug}\n    title: Gallery ${slug}\n    listed: true\n`,
  );
}

describe('kiezkicker theme', () => {
  it('loads as a built-in theme', async () => {
    const theme = await loadTheme([THEMES_DIR], 'kiezkicker');
    expect(theme.manifest.name).toBe('kiezkicker');
  });

  describe('site frame', () => {
    it('renders the ransom-note title with the exact site title', async () => {
      const site = await buildKk({ siteYaml: { title: 'Öl & Kiez Fotos' } });
      const $ = await page(site, 'index.html');
      const link = $('header .site-title a').first();
      expect(link.find('span.kk-ransom__l').length).toBeGreaterThan(0);
      // Words stay together, so a title never breaks mid-word.
      expect(
        link
          .find('span.kk-ransom__w')
          .map((_, el) => $(el).text())
          .get(),
      ).toEqual(['Öl', '&', 'Kiez', 'Fotos']);
      expect(link.text().trim()).toBe('Öl & Kiez Fotos');
    }, 60_000);

    it('keeps emoji and combining marks whole in the ransom title', async () => {
      // 'Cafe' + combining acute (NFD), a camera emoji, a flag (two code points)
      const title = 'Cafe\u0301 \u{1F4F7} \u{1F1E9}\u{1F1EA} Kiez';
      const site = await buildKk({ siteYaml: { title } });
      const $ = await page(site, 'index.html');
      const link = $('header .site-title a').first();
      const letters = link
        .find('span.kk-ransom__l')
        .map((_, el) => $(el).text())
        .get();
      expect(letters).toContain('e\u0301');
      expect(letters).toContain('\u{1F4F7}');
      expect(letters).toContain('\u{1F1E9}\u{1F1EA}');
      expect(link.text()).not.toContain('\uFFFD');
      expect(link.text().trim()).toBe(title);
    }, 60_000);

    it('gives screen readers the title as one name', async () => {
      const $ = await page(
        await buildKk({ siteYaml: { title: 'Öl & Kiez Fotos' } }),
        'index.html',
      );
      expect($('header .site-title a').first().attr('aria-label')).toBe(
        'Öl & Kiez Fotos',
      );
    }, 60_000);

    it('ships its fonts and loads no external fonts', async () => {
      const site = await buildKk();
      const fontsDir = resolve(site.distDir, 'assets', 'theme', 'fonts');
      const files = await readdir(fontsDir);
      expect(files.filter((f) => f.endsWith('.woff2')).sort()).toEqual([
        'anton-regular.woff2',
        'courier-prime-bold.woff2',
        'courier-prime-regular.woff2',
        'special-elite-regular.woff2',
      ]);
      expect(files).toContain('StardosStencil-Bold.ttf');
      const css = await readFile(
        resolve(site.distDir, 'assets', 'theme', 'css', 'fonts.css'),
        'utf-8',
      );
      const faces = css.match(/@font-face\s*\{[^}]*\}/gu) ?? [];
      expect(faces.length).toBe(5);
      for (const face of faces) {
        expect(face).toContain('font-display: swap');
        expect(face).toMatch(/url\(['"]?\.\.\/fonts\//u);
      }
    }, 60_000);

    it('uses a ball as the theme toggle, labelled Flutlicht', async () => {
      const site = await buildKk();
      const $ = await page(site, 'index.html');
      const toggle = $('.theme-toggle').first();
      expect(toggle.length).toBe(1);
      expect(toggle.attr('aria-label') ?? '').toContain('Flutlicht');
      expect(toggle.text()).toContain('⚽');
    }, 60_000);
  });

  describe('homepage cover', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    function freezeDate(): void {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 11, 18, 12, 0));
    }

    it('shows the issue line from the build month', async () => {
      freezeDate();
      const $ = await page(await buildKk(), 'index.html');
      const issue = $('.kk-masthead .kk-issue');
      expect(issue.find('.kk-issue__number').text().trim()).toBe('12/26');
      expect(issue.text().replace(/\s+/gu, ' ')).toContain(
        'Ausgabe Dezember 2026',
      );
      expect($('.kk-subline .kk-subline__price').text().trim()).toBe(
        'gegen Spende · DM 2,–',
      );
    }, 60_000);

    it('names the issue month in German', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2027, 2, 3, 12, 0));
      const $ = await page(await buildKk(), 'index.html');
      expect($('.kk-issue').text().replace(/\s+/gu, ' ')).toContain(
        'Ausgabe März 2027',
      );
      expect($('.kk-issue__number').text().trim()).toBe('03/27');
    }, 60_000);

    it('keeps the masthead to the title, the subtitle goes in the subline', async () => {
      const $ = await page(
        await buildKk({
          siteYaml: { title: 'Obscura', subtitle: 'Film, Beton & Kiez' },
        }),
        'index.html',
      );
      expect($('h1.kk-masthead__name').text().trim()).toBe('Obscura!');
      expect($('.kk-masthead .hero__subtitle').length).toBe(0);
      expect($('.kk-subline .hero__subtitle').text().trim()).toBe(
        'Film, Beton & Kiez',
      );
      // only the title is cut out letter by letter in the header
      expect($('header .site-title__subtitle .kk-ransom__l').length).toBe(0);
    }, 60_000);

    it('lists every listed gallery, the ones after the third only for phones', async () => {
      const site = await buildKk({
        prepare: async (dir) => {
          for (const slug of ['g2', 'g3', 'g4']) await addGallery(dir, slug);
        },
      });
      const $ = await page(site, 'index.html');
      const items = $('.kk-contents__item');
      expect(items.length).toBe(4);
      expect(
        items
          .map((_, el) => String($(el).hasClass('kk-contents__item--more')))
          .get(),
      ).toEqual(['false', 'false', 'false', 'true']);
      const hrefs = items.map((_, el) => $(el).find('a').attr('href')).get();
      expect(hrefs[0]).toMatch(/\/photography\/test-gallery\/$/u);
      expect(hrefs[1]).toMatch(/\/photography\/g2\/$/u);
      expect(hrefs[2]).toMatch(/\/photography\/g3\/$/u);
      expect(
        items
          .map((_, el) => $(el).find('.kk-contents__num').text().trim())
          .get(),
      ).toEqual(['01', '02', '03', '04']);
      expect(items.first().find('.kk-contents__count').text().trim()).toBe(
        '1 photo',
      );
      // wider screens hide the covers and the fourth gallery
      const css = await kkCss(site);
      expect(mediaBlocks(css, '@media (min-width: 48em) {')).toMatch(
        /\.kk-contents__cover,\s*\.kk-contents__item--more\s*\{\s*display:\s*none/u,
      );
    }, 60_000);

    it('gives every gallery a cover that waits until it is needed', async () => {
      const site = await buildKk({
        prepare: async (dir) => {
          await appendFile(
            resolve(dir, 'site', 'config', 'galleries.yaml'),
            '  - slug: empty\n    title: Empty\n    listed: true\n',
          );
        },
      });
      const $ = await page(site, 'index.html');
      const img = $('.kk-contents__cover').first().find('img');
      // hidden on wider screens: lazy, so they don't load it
      expect(img.attr('loading')).toBe('lazy');
      // the title beside it says what it is
      expect(img.attr('alt')).toBe('');
      const file = await sharp(
        resolve(site.distDir, `.${decodeURI(img.attr('src') ?? '')}`),
      ).metadata();
      expect(img.attr('width')).toBe(String(file.width));
      expect(img.attr('height')).toBe(String(file.height));
      // a gallery without photos gets an empty print (":empty" in the CSS)
      expect($('.kk-contents__cover').length).toBe(2);
      expect($('.kk-contents__cover').last().html()).toBe('');
    }, 60_000);

    it('tells the CSS how wide the title is, M and W counting more', async () => {
      const style = async (title: string): Promise<string | undefined> => {
        const $ = await page(
          await buildKk({ siteYaml: { title } }),
          'index.html',
        );
        return $('.kk-masthead__name').attr('style');
      };
      expect(await style('Obscura')).toBe('--kk-letters: 7');
      expect(await style('Wow')).toBe('--kk-letters: 3.8');
    }, 60_000);

    it('shows only existing galleries when fewer than three are listed', async () => {
      const $ = await page(await buildKk(), 'index.html');
      expect($('.kk-contents__item').length).toBe(1);
    }, 60_000);

    it('omits the contents when no gallery is listed', async () => {
      const site = await buildKk({
        prepare: async (dir) => {
          const file = resolve(dir, 'site', 'config', 'galleries.yaml');
          const yaml = await readFile(file, 'utf-8');
          await writeFile(
            file,
            yaml.replaceAll('listed: true', 'listed: false'),
          );
        },
      });
      const $ = await page(site, 'index.html');
      expect($('.kk-contents').length).toBe(0);
    }, 60_000);

    it('puts the hero title on cut-out blocks', async () => {
      const $ = await page(await buildKk(), 'index.html');
      const blocks = $('.kk-cover__headline .kk-cut');
      expect(blocks.first().text().trim()).toBe('Test Photo');
      expect(blocks.eq(1).text()).toContain('Berlin, Germany');
      expect(blocks.eq(1).text()).toContain('2024');
    }, 60_000);

    it('reserves the space of the hero before it loads (obscura-v6x6)', async () => {
      const site = await buildKk();
      const img = (await page(site, 'index.html'))('img.hero__image');
      // The size of the file in src: without it the page jumps on load
      const file = await sharp(
        resolve(site.distDir, `.${decodeURI(img.attr('src') ?? '')}`),
      ).metadata();
      expect(img.attr('width')).toBe(String(file.width));
      expect(img.attr('height')).toBe(String(file.height));
    }, 60_000);

    it('renders the cover without a hero when there is none', async () => {
      const site = await buildKk({
        prepare: async (dir) => {
          // A portrait photo never becomes the hero.
          await sharp({
            create: { width: 80, height: 100, channels: 3, background: '#888' },
          })
            .jpeg()
            .toFile(resolve(photosDir(dir), 'test-gallery', 'test-photo.jpg'));
        },
      });
      const $ = await page(site, 'index.html');
      expect($('img.hero__image').length).toBe(0);
      expect($('.kk-cover__hero').length).toBe(0);
      expect($('.kk-masthead').length).toBe(1);
    }, 60_000);

    it('keeps intro and recent shots after the cover', async () => {
      const site = await buildKk({
        prepare: async (dir) => {
          await writeFile(
            resolve(dir, 'site', 'content', 'pages', 'index.md'),
            'Hello intro\n',
          );
        },
      });
      const $ = await page(site, 'index.html');
      const html = $.html();
      expect($('section.homepage-intro').text()).toContain('Hello intro');
      expect(html.indexOf('homepage-intro')).toBeGreaterThan(
        html.indexOf('kk-cover'),
      );
      expect($('.gallery-grid .kk-thumb').length).toBeGreaterThan(0);
    }, 60_000);
  });

  describe('galleries', () => {
    it('pastes gallery thumbnails with label tape', async () => {
      const $ = await page(
        await buildKk(),
        'photography/test-gallery/index.html',
      );
      const thumbs = $('.gallery-grid .kk-thumb');
      expect(thumbs.length).toBe(1);
      expect(thumbs.first().find('.kk-label').first().text().trim()).toBe(
        'Test Photo',
      );
      expect(thumbs.first().find('.kk-label--brown').text()).toContain(
        'Berlin, Germany',
      );
      for (const attr of [
        'data-pswp-src',
        'data-pswp-width',
        'data-pswp-height',
      ]) {
        expect(thumbs.first().attr(attr), attr).toBeTruthy();
      }
    }, 60_000);

    it('holds the prints in ways that never line up in a column', async () => {
      const site = await buildKk();
      const css = await readFile(
        resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
        'utf-8',
      );
      // the cycles share no factor with two or three columns
      const cycles = [
        ...css.matchAll(/\.gallery-item\.kk-thumb:nth-child\((\d+)n/gu),
      ].map((m) => Number(m[1]));
      expect(new Set(cycles)).toEqual(new Set([3, 5, 7]));
      // the old three-step tilt is only the fallback below two columns
      const wide = css.slice(css.indexOf('/* Five tilts'));
      expect(wide).not.toMatch(/kk-thumb:nth-child\(3n/u);
      // the staples are drawings that ship with the theme; the tape is CSS
      const drawings = [
        ...css.matchAll(
          /kk-thumb:nth-child\(7n[^{]*\{[^}]*url\('\.\.\/images\/([\w-]+\.svg)'\)/gu,
        ),
      ].map((m) => String(m[1]));
      expect(new Set(drawings)).toEqual(
        new Set(['staple-1.svg', 'staple-2.svg']),
      );
      // only clear tape: anything opaque makes the gallery restless
      const prints = css.slice(
        css.indexOf('/* What holds a print'),
        css.indexOf('.kk-thumb__inner {'),
      );
      expect(prints).toContain('background: var(--kk-tape);');
      expect(prints).not.toContain('--kk-tape-strong');
      const shipped = await readdir(
        resolve(site.distDir, 'assets', 'theme', 'images'),
      );
      expect(shipped).toEqual(expect.arrayContaining([...new Set(drawings)]));
    });

    it('reserves the thumbnail space before the photo loads', async () => {
      // Without a known size, masonry measures empty cards first and the
      // thumbnails jump between rows and columns while photos arrive.
      const site = await buildKk();
      const $ = await page(site, 'photography/test-gallery/index.html');
      const img = $('.gallery-grid .kk-thumb img').first();
      const width = Number(img.attr('width'));
      const height = Number(img.attr('height'));
      expect(width).toBeGreaterThan(0);
      expect(height).toBeGreaterThan(0);
      expect(img.attr('style')).toBe(
        `--kk-ratio: ${String(width)} / ${String(height)}`,
      );
      const css = await readFile(
        resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
        'utf-8',
      );
      expect(css).toMatch(
        /\.gallery-grid--masonry \.gallery-item\.kk-thumb img\s*\{[^}]*aspect-ratio:\s*var\(--kk-ratio/u,
      );
    }, 60_000);

    it('never transforms or filters photos', async () => {
      const site = await buildKk();
      const css = await readFile(
        resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
        'utf-8',
      );
      const rules =
        css.replace(/\/\*[\s\S]*?\*\//gu, '').match(/[^{}]+\{[^{}]*\}/gu) ?? [];
      const offending = rules.filter((rule) => {
        const [selector = '', body = ''] = rule.split('{');
        const targetsPhoto = selector
          .split(',')
          .some(
            (sel) =>
              /(?:gallery-item|kk-thumb|photo-detail__image|hero__image|photo-card|pswp)[^,]*\bimg\s*$/u.test(
                sel.trim(),
              ) || /\bimg\.hero__image\s*$|\.hero__image\s*$/u.test(sel.trim()),
          );
        return (
          targetsPhoto &&
          /(?:^|[;\s])(?:transform|filter|mix-blend-mode)\s*:/u.test(body)
        );
      });
      expect(offending).toEqual([]);
    }, 60_000);

    it('renders the gallery index as a table of contents', async () => {
      const $ = await page(await buildKk(), 'photography/index.html');
      // just "Inhalt": the menu already says this is Photography
      expect($('h1').first().text().trim()).toBe('Inhalt');
      expect($('.kk-toc__sub')).toHaveLength(0);
      const rows = $('.kk-toc__row');
      expect(rows.length).toBe(1);
      expect(rows.first().find('.kk-toc__num').text().trim()).toBe('01');
      expect(rows.first().find('.kk-toc__title').text().trim()).toBe(
        'Test Gallery',
      );
      expect(rows.first().find('.kk-toc__count').text().trim()).toBe('1 photo');
      expect(rows.first().find('img').length).toBe(1);
    }, 60_000);

    it('uses pasted thumbnails on tag and location pages', async () => {
      const site = await buildKk();
      const tag = await page(site, 'tags/test/index.html');
      expect(tag('.kk-thumb').length).toBeGreaterThan(0);
      const locations = (
        await readdir(resolve(site.distDir, 'locations'), {
          withFileTypes: true,
        })
      ).filter((e) => e.isDirectory());
      expect(locations.length).toBeGreaterThan(0);
      const location = await page(
        site,
        `locations/${locations[0]?.name ?? ''}/index.html`,
      );
      expect(location('.kk-thumb').length).toBeGreaterThan(0);
    }, 60_000);
  });

  describe('photo page', () => {
    const photoPage = 'photography/test-gallery/test-photo/index.html';

    it('shows metadata on an index card', async () => {
      const $ = await page(await buildKk(), photoPage);
      expect($('.kk-card .photo-meta').length).toBe(1);
      expect($('.kk-card .kk-card__title').text().trim()).toBe(
        'Karteikarte · Foto',
      );
      expect($('.kk-card .kk-stamp').text().trim()).toBe('15 JUN 2024');
    }, 60_000);

    it('never puts the date stamp between the card header and the rows', async () => {
      const site = await buildKk();
      const $ = await page(site, photoPage);
      // narrow cards: the stamp follows the rows (bottom right), so the rows
      // start right under the header
      const children = $('.kk-card')
        .children()
        .map((_, el) => $(el).attr('class') ?? '')
        .get();
      expect(children.indexOf('kk-stamp')).toBeGreaterThan(
        children.findIndex((c) => c.includes('photo-meta')),
      );
      // wide cards: next to the header from the width heading, gap and stamp
      // need (about 326px), not later
      const css = await readFile(
        resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
        'utf-8',
      );
      expect(css).toMatch(
        /@container kk-card \(min-width: 21rem\) \{\s*\.kk-card \.kk-stamp \{[^}]*position:\s*absolute/u,
      );
    }, 60_000);

    it('keeps the card under the text until the screen is 70em wide', async () => {
      // Side by side, the card is the wider one (many photos have no caption),
      // and the text still needs a readable width: below 70em they stack.
      const css = await kkCss(await buildKk());
      const wide = mediaBlocks(css, '@media (min-width: 70em) {');
      expect(wide).toMatch(
        /\.photo-detail__body\s*\{[^}]*grid-template-columns:\s*minmax\(0, 5fr\) minmax\(0, 6fr\)/u,
      );
      expect(wide).toMatch(
        /\.photo-detail__body > \.kk-card\s*\{[^}]*grid-column:\s*2/u,
      );
      for (const narrower of ['48em', '64em']) {
        expect(
          mediaBlocks(css, `@media (min-width: ${narrower}) {`),
        ).not.toMatch(/\.photo-detail|\.kk-card/u);
      }
    }, 60_000);

    it('follows photo_display_fields', async () => {
      const site = await buildKk({
        siteYaml: { photo_display_fields: ['-camera'] },
      });
      const $ = await page(site, photoPage);
      const labels = $('.photo-meta__label')
        .map((_, el) => $(el).text().trim())
        .get();
      expect(labels).not.toContain('Camera');
      expect(labels).toContain('Location');
    }, 60_000);

    it('puts tag stickers on the card', async () => {
      const $ = await page(await buildKk(), photoPage);
      const last = $('.kk-card .photo-meta > li').last();
      expect(last.find('.photo-meta__label').text().trim()).toBe('Tags');
      const tags = last.find('a.tag');
      expect(tags.length).toBe(1);
      expect(tags.first().hasClass('kk-sticker')).toBe(true);
    }, 60_000);

    it('never stretches the tag stickers on the card', async () => {
      // The tag row hangs over the card edge with a negative margin; a
      // stretched grid/flex item would grow every sticker with it and leave
      // the text at the top.
      const site = await buildKk();
      const css = await readFile(
        resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
        'utf-8',
      );
      const rule =
        css
          .replace(/\/\*[\s\S]*?\*\//gu, '')
          .match(/\.kk-card \.photo-meta__tags\s*\{[^}]*\}/u)?.[0] ?? '';
      expect(rule).toMatch(/align-self:\s*start/u);
      expect(rule).toMatch(/align-items:\s*center/u);
    }, 60_000);

    it('tapes the photo on the detail page and in the lightbox', async () => {
      const site = await buildKk();
      const themeAssets = resolve(site.distDir, 'assets', 'theme');
      const css = (
        await readFile(resolve(themeAssets, 'css', 'style.css'), 'utf-8')
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      for (const sel of [
        '.photo-detail__image::before',
        '.photo-detail__image::after',
        '.kk-lb-tape::before',
        '.kk-lb-tape::after',
      ]) {
        const tapeRule = new RegExp(
          `${sel.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}[^{]*\\{[^}]*var\\(--kk-tape\\)`,
          'u',
        );
        const shared = new RegExp(
          `${sel.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}\\s*,[^{]*\\{[^}]*var\\(--kk-tape\\)|,\\s*${sel.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}\\s*\\{[^}]*var\\(--kk-tape\\)`,
          'u',
        );
        expect(tapeRule.test(css) || shared.test(css), sel).toBe(true);
      }
      // Tape is hidden while zoomed in, so it never scales with the photo.
      expect(css).toMatch(
        /\.pswp--zoomed-in \.kk-lb-tape[^{]*\{[^}]*opacity:\s*0/u,
      );
      const js = await readFile(
        resolve(themeAssets, 'js', 'lightbox.js'),
        'utf-8',
      );
      expect(js).toContain("on('imageSizeChange'");
      expect(js).toContain('kk-lb-tape');
    }, 60_000);

    it('puts photo titles in red and the dark-mode ball on its own', async () => {
      const site = await buildKk();
      const cssDir = resolve(site.distDir, 'assets', 'theme', 'css');
      const strip = (css: string): string =>
        css.replace(/\/\*[\s\S]*?\*\//gu, '');
      const style = strip(
        await readFile(resolve(cssDir, 'style.css'), 'utf-8'),
      );
      const lightbox = strip(
        await readFile(resolve(cssDir, 'lightbox.css'), 'utf-8'),
      );
      const last = (css: string, sel: string): string => {
        const rules = css.match(/[^{}]+\{[^{}]*\}/gu) ?? [];
        return (
          rules.filter((r) => (r.split('{')[0] ?? '').trim() === sel).pop() ??
          ''
        );
      };
      expect(lightbox).toMatch(
        /\.pswp-caption__title\s*\{[^}]*background:\s*var\(--kk-red\)/u,
      );
      expect(last(style, '.photo-detail__title')).toMatch(
        /color:\s*var\(--kk-red/u,
      );
      const toggle = last(style, '.theme-toggle');
      expect(toggle).toMatch(/border:\s*(?:0|none)/u);
      expect(toggle).toMatch(/box-shadow:\s*none/u);
      expect(toggle).toMatch(/min-width:\s*2\.75rem/u);
    }, 60_000);

    it('circles the active gallery layout like the current page', async () => {
      const site = await buildKk();
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      const rules = css.match(/[^{}]+\{[^{}]*\}/gu) ?? [];
      const last = (sel: string): string =>
        rules.filter((r) => (r.split('{')[0] ?? '').trim() === sel).pop() ?? '';
      const active = last('.gallery-layout-toggle button.is-active');
      expect(active).toMatch(/border-color:\s*transparent/u);
      expect(active).toMatch(/box-shadow:\s*none/u);
      expect(active).toMatch(/background:\s*none/u);
      const circle = last('.gallery-layout-toggle button.is-active::before');
      expect(circle).toMatch(/border:\s*2\.5px solid var\(--kk-red\)/u);
      expect(circle).toMatch(/border-radius:\s*48%/u);
    }, 60_000);

    it('lines the index card up with the top of the title letters', async () => {
      const site = await buildKk();
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      const rules = css.match(/[^{}]+\{[^{}]*\}/gu) ?? [];
      const last = (sel: string): string =>
        rules.filter((r) => (r.split('{')[0] ?? '').trim() === sel).pop() ?? '';
      // one size for the title and the card offset, so they move together
      expect(last('.photo-detail__title')).toMatch(
        /font-size:\s*var\(--kk-detail-title-size\)/u,
      );
      // the cap height of Anton starts 0.0625em below its line box
      expect(last('.photo-detail__body > .kk-card')).toMatch(
        /margin-top:\s*calc\(0\.0625 \* var\(--kk-detail-title-size\)\)/u,
      );
    }, 60_000);

    it('lays every page out on one magazine sheet', async () => {
      const site = await buildKk();
      const $ = await page(site, 'photography/test-gallery/index.html');
      const sheet = $('body > .kk-page');
      expect(sheet.length).toBe(1);
      for (const part of ['.site-header', 'main', '.site-footer']) {
        expect(sheet.children(part).length, part).toBe(1);
      }
      expect(sheet.children('.kk-tape-stripe').length).toBe(2);
    }, 60_000);

    it('shows the sheet as a magazine only on wide screens', async () => {
      const site = await buildKk();
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      // the shadow and the width limit live in a min-width media query only
      const wide = /@media \(min-width: 73em\) \{([\s\S]*?)\n\}/u.exec(css);
      expect(wide, 'wide-screen block').not.toBeNull();
      const block = wide?.[1] ?? '';
      expect(block).toMatch(/\.kk-page\s*\{[^}]*max-width:\s*1100px/u);
      expect(block).toMatch(/\.kk-page\s*\{[^}]*box-shadow:/u);
      const outside = css.replace(wide?.[0] ?? '', '');
      const pageRules =
        outside.match(/(?:^|\})\s*\.kk-page\s*\{[^}]*\}/gu) ?? [];
      for (const rule of pageRules) {
        expect(rule).not.toMatch(/box-shadow|max-width/u);
      }
      // galleries keep three columns, however wide the window
      expect(css).toMatch(
        /@media \(min-width: 90em\) \{\s*\.gallery-grid,\s*\.gallery-grid--masonry\s*\{\s*grid-template-columns:\s*repeat\(3, 1fr\)/u,
      );
    }, 60_000);

    it('lines the title and the menu up on one baseline', async () => {
      const site = await buildKk();
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      // every block for the query, joined (a query can occur more than once)
      const block = (query: string): string => {
        const head = `@media ${query} {`;
        const parts: string[] = [];
        let start = css.indexOf(head);
        while (start >= 0) {
          const end = css.indexOf('\n}', start);
          parts.push(css.slice(start, end));
          start = css.indexOf(head, end);
        }
        return parts.join('\n');
      };
      expect(block('(min-width: 48em)')).toMatch(
        /\.site-header\s*\{[^}]*align-items:\s*baseline/u,
      );
      // ...and the row sits in the middle: the ball's 44px tap target must
      // not push the row up, and no minimum height pads only the bottom
      expect(block('(min-width: 48em)')).toMatch(
        /\.theme-toggle\s*\{[^}]*margin-block:\s*-0\.75rem/u,
      );
      expect(block('(min-width: 48em)')).toMatch(
        /\.site-header\s*\{[^}]*min-height:\s*0/u,
      );
      // the ball centred between cap height and baseline of the menu words
      // (it hung 2px low); translate, so the hover rotation still composes
      expect(block('(min-width: 48em)')).toMatch(
        /\.kk-ball\s*\{[^}]*translate:\s*0 -0\.08em/u,
      );
      // the header never shows the subtitle, so it needs no rules for it
      expect(css).not.toMatch(
        /\.kk-ransom \.site-title__(subtitle|separator)/u,
      );
      expect(css).not.toContain('(max-width: 68.749em)');
      // title and menu keep sharing one line: no centring override left
      expect(css).not.toContain('(min-width: 48em) and (max-width: 68.749em)');
    }, 60_000);

    it('gives the title the room on phones', async () => {
      const site = await buildKk({
        siteYaml: { title: 'Obscura', subtitle: 'Film, Beton & Kiez' },
      });
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      const head = '@media (max-width: 47.999em) {';
      const parts: string[] = [];
      let start = css.indexOf(head);
      while (start >= 0) {
        const end = css.indexOf('\n}', start);
        parts.push(css.slice(start, end));
        start = css.indexOf(head, end);
      }
      const phone = parts.join('\n');
      // the cut-out title gets the line to itself, near its desktop size
      expect(phone).toMatch(
        /\.site-title\.kk-ransom\s*\{[^}]*font-size:\s*clamp\(1\.35rem, 6vw, 1\.6rem\)/u,
      );
      // the letters are laid out as a flex row, so no line-box space for
      // descenders sits under them and they centre on the burger
      expect(phone).toMatch(
        /\.kk-ransom a\s*\{[^}]*display:\s*flex;[^}]*flex-wrap:\s*wrap;[^}]*align-items:\s*center/u,
      );
      expect(phone).not.toMatch(/font-size:\s*0\.95rem/u);
      // a word longer than the line wraps instead of running into the burger
      expect(phone).toMatch(
        /\.kk-ransom__w\s*\{[^}]*display:\s*inline-flex;[^}]*flex-wrap:\s*wrap/u,
      );
      // the header shows the title only, at every width; the tab title and
      // the link label still carry the subtitle
      const $ = cheerio.load(
        await readFile(resolve(site.distDir, 'index.html'), 'utf-8'),
      );
      expect(
        $('header .site-title__subtitle, header .site-title__separator'),
      ).toHaveLength(0);
      expect($('header .site-title a').text().trim()).toBe('Obscura');
      expect($('header .site-title a').attr('aria-label')).toContain(
        'Film, Beton & Kiez',
      );
      expect($('title').text()).toContain('Film, Beton & Kiez');
    }, 60_000);

    it('opens the burger menu as a ransom note on frosted paper', async () => {
      const site = await buildKk();
      const css = await kkCss(site);
      const phone = phoneCss(css);
      // the page shows through, blurred; plain paper where color-mix or the
      // blur is missing
      expect(phone).toMatch(
        /\.site-nav\s*\{[^}]*background:\s*var\(--kk-paper\);\s*background:\s*color-mix\(in srgb, var\(--kk-paper\) 78%, transparent\);[^}]*backdrop-filter:\s*blur\(6px\)/u,
      );
      // links are cut-out words: ink and paper swap by themselves in
      // Flutlicht, so one rule set serves both modes
      expect(phone).toMatch(
        /\.site-nav a\s*\{[^}]*--kk-cut-text:\s*var\(--kk-paper\);[^}]*font-family:\s*var\(--kk-font-head\)[^}]*background:\s*var\(--kk-ink\);/u,
      );
      expect(phone).toMatch(
        /\.site-nav a:nth-child\(even\)\s*\{[^}]*--kk-cut-text:\s*var\(--kk-ink\);[^}]*background:\s*var\(--kk-paper-light\)/u,
      );
      for (const n of ['4n + 1', '4n + 2', '4n + 3', '4n']) {
        expect(phone, n).toMatch(
          new RegExp(
            `\\.site-nav\\.is-open a:nth-child\\(${n.replace(/\+/gu, '\\+')}\\)\\s*\\{[^}]*transform:\\s*rotate\\(`,
            'u',
          ),
        );
      }
      // the current page is the red cut-out, no marker circle
      expect(phone).toMatch(
        /\.site-nav a\[aria-current="page"\]\s*\{[^}]*--kk-cut-text:\s*#fff;[^}]*background:\s*var\(--kk-red\)/u,
      );
      expect(phone).toMatch(
        /\.site-nav a\[aria-current="page"\]::before\s*\{[^}]*content:\s*none/u,
      );
      // a word lifts on hover and focus, at once, and is pressed on tap
      expect(phone).toMatch(
        /\.site-nav\.is-open a:hover,\s*\.site-nav\.is-open a:focus-visible\s*\{[^}]*transform:\s*rotate\(0\) translate\(-2px, -3px\);[^}]*transition-delay:\s*0s/u,
      );
      expect(phone).toMatch(
        /\.site-nav\.is-open a:active\s*\{[^}]*transform:\s*rotate\(0\) translate\(2px, 2px\)/u,
      );
      // the general link hover colour must not reach a cut-out word: it
      // made dark words on dark paper disappear
      expect(phone).toMatch(
        /\.site-nav\.is-open a:hover,\s*\.site-nav\.is-open a:focus-visible\s*\{[^}]*color:\s*var\(--kk-cut-text\)/u,
      );
      for (const sel of [
        /\.site-nav a\s*\{([^}]*--kk-cut-ring[^}]*)\}/u,
        /\.site-nav a:nth-child\(even\)\s*\{([^}]*)\}/u,
        /\.site-nav a\[aria-current="page"\]\s*\{([^}]*)\}/u,
      ]) {
        expect(phone.match(sel)?.[1] ?? '', sel.source).toMatch(
          /--kk-cut-text:[^;]+;[^}]*color:\s*var\(--kk-cut-text\)/u,
        );
      }
      // the X is a cut-out under the list; the burger waits in the header
      expect(phone).toMatch(
        /\.site-nav__close\s*\{[^}]*display:\s*block;[^}]*background:\s*var\(--kk-ink\)/u,
      );
      expect(phone).toMatch(
        /\.nav-toggle\[aria-expanded="true"\]\s*\{[^}]*visibility:\s*hidden/u,
      );
      expect(outsidePhone(css)).toMatch(
        /\.site-nav__close\s*\{[^}]*display:\s*none/u,
      );
      // no mode-specific overrides that invert the sheet
      expect(css).not.toMatch(/\]\s*\.site-nav\b/u);
      expect(css).not.toMatch(/\]\s*\.nav-toggle\b/u);
      // the desktop marker circle is an outline, never a filled blob
      for (const m of css.matchAll(
        /\.site-nav a\[aria-current="page"\]::before\s*\{([^}]*)\}/gu,
      )) {
        expect(m[1]).not.toMatch(/background:\s*var/u);
      }
    }, 60_000);

    it('closes the menu with a button right under its links', async () => {
      const site = await buildKk();
      const $ = await page(site, 'index.html');
      const close = $('nav.site-nav').children().last();
      expect(close.is('button.site-nav__close')).toBe(true);
      expect(close.attr('type')).toBe('button');
      expect(close.attr('aria-label')).toBe('Close menu');
      // wired to the same close as Escape and the burger
      expect($('script:not([src])').text()).toMatch(
        /querySelector\('\.site-nav__close'\)[\s\S]*addEventListener\('click', closeNav\)/u,
      );
    }, 60_000);

    it('sets the homepage intro between its two rules with equal space', async () => {
      const site = await buildKk();
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      // above the text: the intro's own rule plus space-xl; below it the
      // content's space-xl up to the Recent Shots rule, and nothing extra
      const rule =
        /\.kk-cover \+ \.homepage-intro,\s*\.homepage-intro\s*\{([^}]*)\}/u.exec(
          css,
        );
      expect(rule?.[1]).toMatch(/padding-top:\s*var\(--space-xl\)/u);
      expect(rule?.[1]).toMatch(/margin-bottom:\s*0/u);
    }, 60_000);

    it('scales the post title down on phones, so ordinary words fit', async () => {
      const site = await buildKk();
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      // a fixed 3rem split "POLYCHROME" at 320px; from 480px on it is 3rem
      // again. Only words longer than the whole line may still break.
      const h1 = [
        ...css.matchAll(/(?:^|\})\s*\.post-header h1\s*\{([^}]*)\}/gu),
      ]
        .map((m) => m[1] ?? '')
        .join('\n');
      expect(h1).toMatch(/font-size:\s*clamp\(2rem, 10vw, 3rem\)/u);
      expect(h1).toMatch(/overflow-wrap:\s*anywhere/u);
    }, 60_000);

    it('gives quote boxes the same space at top and bottom', async () => {
      const site = await buildKk();
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      // the last paragraph's margin must not read as an empty last line
      expect(css).toMatch(
        /\.post-body blockquote > :last-child,\s*\.page-body blockquote > :last-child\s*\{[^}]*margin-bottom:\s*0/u,
      );
      expect(css).toMatch(
        /\.post-body blockquote > :first-child,\s*\.page-body blockquote > :first-child\s*\{[^}]*margin-top:\s*0/u,
      );
    }, 60_000);

    it('keeps Flutlicht readable and in sync', async () => {
      const site = await buildKk();
      const css = await readFile(
        resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
        'utf-8',
      );
      const tokens = (block: string): Map<string, string> =>
        new Map(
          [...block.matchAll(/(--[\w-]+):\s*([^;]+);/gu)].map(
            (m) => [m[1] ?? '', (m[2] ?? '').trim()] as [string, string],
          ),
        );
      const attr = /:root\[data-theme="dark"\] \{([^}]*)\}/u.exec(css)?.[1];
      const media =
        /@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme="light"\]\) \{([^}]*)\}/u.exec(
          css,
        )?.[1];
      expect(attr).toBeDefined();
      expect(media).toBeDefined();
      const dark = tokens(attr ?? '');
      // the ⚽ switch and the system setting give the same Flutlicht
      expect(tokens(media ?? '')).toEqual(dark);

      const luminance = (hex: string): number => {
        const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
          const c = parseInt(hex.slice(i, i + 2), 16) / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const contrast = (a: string, b: string): number => {
        const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
      };
      const get = (name: string): string => dark.get(name) ?? '#000000';
      // a touch brighter than the first Flutlicht (#1b1611)
      expect(luminance(get('--kk-paper'))).toBeGreaterThan(
        luminance('#1b1611'),
      );
      // the desk stays darker than the sheet
      expect(luminance(get('--kk-desk'))).toBeLessThan(
        luminance(get('--kk-paper')),
      );
      // small text passes WCAG AA on paper and on cards
      for (const bg of [
        '--kk-paper',
        '--kk-paper-light',
        '--color-bg-subtle',
      ]) {
        for (const fg of [
          '--kk-ink',
          '--kk-ink-dim',
          '--kk-red-text',
          '--kk-brown',
          '--color-text-tertiary',
          '--color-link',
        ]) {
          expect(
            contrast(get(fg), get(bg)),
            `${fg} on ${bg}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }, 60_000);

    it('hides the date stamp when the date is hidden', async () => {
      const site = await buildKk({
        siteYaml: { photo_display_fields: ['-date'] },
      });
      const $ = await page(site, photoPage);
      expect($('.kk-card').length).toBe(1);
      expect($('.kk-stamp').length).toBe(0);
    }, 60_000);

    it('keeps the index card straight', async () => {
      const site = await buildKk();
      const css = await readFile(
        resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
        'utf-8',
      );
      const rules =
        css.replace(/\/\*[\s\S]*?\*\//gu, '').match(/[^{}]+\{[^{}]*\}/gu) ?? [];
      const tilted = rules.filter((rule) => {
        const [selector = '', body = ''] = rule.split('{');
        return (
          selector
            .split(',')
            .some((sel) => /\.kk-card\s*$/u.test(sel.trim())) &&
          /(?:^|[;\s])transform\s*:/u.test(body)
        );
      });
      expect(tilted).toEqual([]);
    }, 60_000);

    it('shows only existing rows for a sparse photo', async () => {
      const site = await buildKk({
        prepare: async (dir) => {
          const gallery = resolve(photosDir(dir), 'test-gallery');
          await cp(
            resolve(gallery, 'test-photo.jpg'),
            resolve(gallery, 'bare.jpg'),
          );
          await writeFile(resolve(gallery, 'bare.yaml'), 'title: Bare\n');
        },
      });
      const $ = await page(site, 'photography/test-gallery/bare/index.html');
      const labels = $('.photo-meta__label')
        .map((_, el) => $(el).text().trim())
        .get();
      for (const absent of ['Camera', 'Lens', 'Settings', 'Tags']) {
        expect(labels).not.toContain(absent);
      }
      $('.photo-meta__value').each((_, el) => {
        expect($(el).text().trim()).not.toBe('');
      });
    }, 60_000);

    it('omits the card when no row remains', async () => {
      const site = await buildKk({
        siteYaml: {
          photo_display_fields: [
            '-date',
            '-camera',
            '-lens',
            '-settings',
            '-location',
            '-tags',
            '-photographer',
            '-license',
          ],
        },
      });
      const $ = await page(site, photoPage);
      expect($('.kk-card').length).toBe(0);
      expect($('.photo-detail__title').text().trim()).toBe('Test Photo');
    }, 60_000);

    it('uses German month abbreviations on the stamp', async () => {
      const site = await buildKk({
        prepare: async (dir) => {
          const gallery = resolve(photosDir(dir), 'test-gallery');
          await cp(
            resolve(gallery, 'test-photo.jpg'),
            resolve(gallery, 'winter.jpg'),
          );
          await writeFile(
            resolve(gallery, 'winter.yaml'),
            'title: Winter\ndate: 2019-12-20\n',
          );
        },
      });
      const $ = await page(site, 'photography/test-gallery/winter/index.html');
      expect($('.kk-stamp').text().trim()).toBe('20 DEZ 2019');
    }, 60_000);
  });

  describe('blog, pages, sticker walls, 404', () => {
    async function checkWall(
      site: FixtureBuild,
      indexPath: string,
      prefix: string,
    ): Promise<void> {
      const $ = await page(site, indexPath);
      const stickers = $('.kk-sticker-wall a.kk-sticker');
      expect(stickers.length).toBeGreaterThan(0);
      for (const el of stickers.toArray()) {
        const sticker = $(el);
        const href = sticker.attr('href') ?? '';
        expect(href).toMatch(new RegExp(`/${prefix}/[^/]+/$`, 'u'));
        const linked = await page(
          site,
          `${href.replace(/^\//u, '')}index.html`,
        );
        expect(sticker.find('.kk-sticker__count').text().trim()).toBe(
          String(linked('.kk-thumb').length),
        );
        expect(
          ['kk-sticker--s', 'kk-sticker--m', 'kk-sticker--l'].filter((c) =>
            sticker.hasClass(c),
          ).length,
        ).toBe(1);
      }
    }

    it('renders the tag index as a sticker wall', async () => {
      const site = await buildKk();
      await checkWall(site, 'tags/index.html', 'tags');
      const $ = await page(site, 'tags/index.html');
      expect(
        $('.kk-sticker-wall a.kk-sticker[href$="/tags/test/"]').length,
      ).toBe(1);
    }, 60_000);

    it('keeps the text colour of a sticker on hover', async () => {
      // the general a:hover is dark brown in light mode: unreadable on red
      const css = await kkCss(await buildKk());
      for (const [sticker, colour] of [
        ['a.kk-sticker', 'var(--kk-ink)'],
        ['a.kk-sticker--red', 'var(--kk-on-red)'],
        ['a.kk-sticker--brown', '#f6f3ed'],
      ] as const) {
        expect(css).toContain(`${sticker}:hover { color: ${colour}; }`);
      }
    }, 60_000);

    it('turns footer links and social icons signal red on hover', async () => {
      const css = await kkCss(await buildKk());
      expect(css).toMatch(
        /\.site-footer a:hover\s*\{\s*color:\s*var\(--kk-red\)/u,
      );
      expect(css).toMatch(
        /\.site-footer a:focus-visible\s*\{\s*color:\s*var\(--kk-red-text\)/u,
      );
    }, 60_000);

    it('renders the location index as a sticker wall', async () => {
      await checkWall(await buildKk(), 'locations/index.html', 'locations');
    }, 60_000);

    it('says ABSEITS on the 404 page, and nothing more', async () => {
      const site = await buildKk();
      const $ = await page(site, '404.html');
      const block = $('main .kk-offside');
      expect(block.find('h1').text().trim()).toBe('ABSEITS!');
      expect(block.find('.kk-offside__code').text().trim()).toBe(
        '404 · page not found',
      );
      // the header menu is always there: no message, no links of its own
      expect(block.children().length).toBe(2);
      expect($('main a').length).toBe(0);
      expect($('.error-page__message, .error-page__links').length).toBe(0);
      // title and code centred as one block between header and footer
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      expect(css).toMatch(
        /main:has\(\.kk-offside\),\s*main:has\(\.kk-offside\) > \.content\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column/u,
      );
      const offside = /\.kk-offside\s*\{([^}]*)\}/u.exec(css)?.[1] ?? '';
      expect(offside).toMatch(/flex:\s*1/u);
      expect(offside).toMatch(/align-items:\s*center/u);
      expect(offside).toMatch(/justify-content:\s*center/u);
      expect(offside).toMatch(/text-align:\s*center/u);
    }, 60_000);

    it('tapes photo cards in posts', async () => {
      const site = await buildKk();
      const css = await readFile(
        resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
        'utf-8',
      );
      expect(css).toMatch(
        /\.kk-[a-z-]*[^{]*\.photo-card|\.photo-card[^{]*\{[^}]*kk-|\/\* Kiezkicker: photo cards/u,
      );
    }, 60_000);

    it('shows post tags as stickers', async () => {
      const $ = await page(await buildKk(), 'blog/hello-world/index.html');
      const tag = $('.post-list__tags .tag').first();
      expect(tag.text().trim()).toBe('test');
      expect(tag.hasClass('kk-sticker')).toBe(true);
    }, 60_000);

    async function addPost(
      dir: string,
      slug: string,
      date: string,
      body = 'Just text.',
    ): Promise<void> {
      await writeFile(
        resolve(dir, 'site', 'content', 'posts', `${slug}.md`),
        `---\ntitle: ${slug}\ndate: ${date}\ntags:\n  - test\nsummary: About ${slug}\n---\n\n${body}\n`,
      );
    }

    it('opens the blog with the newest post as lead story', async () => {
      const site = await buildKk({
        prepare: async (dir) => {
          await addPost(dir, 'older', '2024-01-01');
          await addPost(dir, 'oldest', '2023-01-01');
        },
      });
      const $ = await page(site, 'blog/index.html');
      const lead = $('.kk-lead');
      expect(lead).toHaveLength(1);
      expect(lead.hasClass('kk-lead--text')).toBe(false);
      expect(lead.find('.kk-lead__title a').text().trim()).toBe('Hello World');
      const img = lead.find('.kk-lead__photo img');
      expect(img).toHaveLength(1);
      expect(Number(img.attr('width'))).toBeGreaterThan(0);
      expect(Number(img.attr('height'))).toBeGreaterThan(0);
      expect(img.attr('style')).toMatch(/--kk-ratio:/u);
      // sharp on retina screens: the browser picks the variant
      expect(img.attr('srcset')).toMatch(/\d+w/u);
      expect(img.attr('sizes')).toBeTruthy();
      expect(lead.find('.kk-lead__kicker .kk-label').text().trim()).toBe(
        'Latest',
      );
      // the title is the way in; no separate "Read on" link
      expect(lead.find('.kk-lead__title a').attr('href')).toMatch(
        /\/blog\/hello-world\/$/u,
      );
      expect(lead.find('.kk-lead__more')).toHaveLength(0);
      expect(lead.text()).not.toMatch(/Read on/u);
    }, 60_000);

    it('lists the older posts as numbered contents', async () => {
      const site = await buildKk({
        prepare: async (dir) => {
          await addPost(dir, 'older', '2024-01-01');
          await addPost(dir, 'oldest', '2023-01-01');
        },
      });
      const $ = await page(site, 'blog/index.html');
      expect($('h2.kk-posts-head .kk-label').text().trim()).toBe(
        'In this issue',
      );
      const items = $('ol.kk-posts > li.kk-posts__item');
      expect(items).toHaveLength(2);
      expect(
        items
          .map((_, el) => $(el).find('.kk-posts__title a').text().trim())
          .get(),
      ).toEqual(['older', 'oldest']);
      // counted from the oldest post, so a post keeps its number
      expect(
        items.map((_, el) => $(el).find('.kk-posts__no').text().trim()).get(),
      ).toEqual(['02', '01']);
      expect(items.first().find('.kk-posts__no').attr('aria-hidden')).toBe(
        'true',
      );
      expect(items.first().find('.kk-posts__summary').text().trim()).toBe(
        'About older',
      );
      expect(items.first().find('.kk-posts__meta time')).toHaveLength(1);
      expect(items.first().find('.kk-posts__meta .kk-sticker')).toHaveLength(1);
    }, 60_000);

    it('shows only the lead story for a single post', async () => {
      const $ = await page(await buildKk(), 'blog/index.html');
      expect($('.kk-lead')).toHaveLength(1);
      expect($('.kk-posts')).toHaveLength(0);
      expect($('.kk-posts-head')).toHaveLength(0);
    }, 60_000);

    it('drops the photo frame when the lead post has no photo', async () => {
      const site = await buildKk({
        prepare: async (dir) => {
          await addPost(dir, 'newest', '2025-01-01');
        },
      });
      const $ = await page(site, 'blog/index.html');
      const lead = $('.kk-lead');
      expect(lead.find('.kk-lead__title a').text().trim()).toBe('newest');
      expect(lead.hasClass('kk-lead--text')).toBe(true);
      expect(lead.find('.kk-lead__photo')).toHaveLength(0);
    }, 60_000);

    it('lays the lead story out in two columns only on wide screens', async () => {
      const site = await buildKk();
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      const wide =
        /@media \(min-width: 48em\) \{\s*\.kk-lead \{([^}]*)\}/u.exec(css);
      expect(wide?.[1]).toMatch(/grid-template-columns:/u);
      const outside = css.replace(wide?.[0] ?? '', '');
      const base = /(?:^|\})\s*\.kk-lead\s*\{([^}]*)\}/u.exec(outside);
      expect(base?.[1]).toMatch(/display:\s*grid/u);
      expect(base?.[1]).not.toMatch(/grid-template-columns/u);
      // the text-only lead never gets the photo column
      expect(css).toMatch(
        /\.kk-lead--text\s*\{[^}]*grid-template-columns:\s*1fr/u,
      );
      expect(css).toMatch(
        /\.kk-lead__title\s*\{[^}]*overflow-wrap:\s*anywhere/u,
      );
      expect(css).toMatch(
        /\.kk-posts__title\s*\{[^}]*overflow-wrap:\s*anywhere/u,
      );
    }, 60_000);

    it('tapes the gallery covers on without a frame', async () => {
      const site = await buildKk();
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      const cover =
        /(?:^|\})\s*\.kk-toc__cover\s*\{([^}]*)\}/u.exec(css)?.[1] ?? '';
      expect(cover).toMatch(/padding:\s*0;/u);
      // no frame either: in Flutlicht the ink-coloured frame reads as a white border
      expect(cover).toMatch(/border:\s*0;/u);
      expect(cover).not.toMatch(/background:\s*var\(--kk-paper-light\)/u);
      // the tape strip stays
      expect(css).toMatch(/\.kk-toc__cover::before\s*\{[^}]*var\(--kk-tape/u);
    }, 60_000);

    it('gives a gallery cover the whole width on narrow screens, centred', async () => {
      const site = await buildKk();
      const css = await kkCss(site);
      // narrow screens (below 40em): one gallery per row, cover on top, as
      // wide as the column; on a phone held sideways no taller than 70% of
      // the screen (3:2, so 105svh wide), the entry centred
      const link =
        /(?:^|\})\s*\.kk-toc__link\s*\{([^}]*)\}/u.exec(css)?.[1] ?? '';
      expect(link).toMatch(
        /width:\s*min\(100%, 105vh\);\s*width:\s*min\(100%, 105svh\);/u,
      );
      expect(link).toMatch(/margin-inline:\s*auto/u);
      const cover =
        /(?:^|\})\s*\.kk-toc__cover\s*\{([^}]*)\}/u.exec(css)?.[1] ?? '';
      expect(cover).not.toMatch(/max-width/u);
      // from 40em the typed line is back, as wide as the page
      const wide = css.slice(
        css.indexOf('@media (min-width: 40em) {\n  .kk-toc__link'),
      );
      expect(/\.kk-toc__link\s*\{([^}]*)\}/u.exec(wide)?.[1] ?? '').toMatch(
        /width:\s*auto;[^}]*margin-inline:\s*0/u,
      );
    }, 60_000);

    it('drops the issue number when the issue wraps under the title', async () => {
      const css = await kkCss(await buildKk());
      // below 40em the issue is one line under the title; "Ausgabe Dezember
      // 2026" says it all, so "12/26" goes, in the same block as the wrap
      const head = '@media (max-width: 39.999em) {\n  .kk-issue {';
      const start = css.indexOf(head);
      expect(start).toBeGreaterThan(-1);
      const block = css.slice(start, css.indexOf('\n}', start));
      expect(block).toMatch(/\.kk-issue\s*\{[^}]*flex:\s*1 0 100%/u);
      expect(block).toMatch(/\.kk-issue__number\s*\{[^}]*display:\s*none/u);
      // wider, the number stays: this is the only rule that hides it
      expect(
        css.match(/\.kk-issue__number\s*\{[^}]*display:\s*none/gu),
      ).toHaveLength(1);
    }, 60_000);

    it('keeps the blog contents apart from the other contents lists', async () => {
      // the gallery index ("Inhalt", .kk-toc) and the homepage's issue line
      // (.kk-issue) must not pick up the blog list's rules, and vice versa
      const site = await buildKk();
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      expect(css.match(/(?:^|\})\s*\.kk-toc\s*\{/gu)).toHaveLength(1);
      expect(css.match(/(?:^|\})\s*\.kk-toc__title\s*\{/gu)).toHaveLength(1);
      const toc = /(?:^|\})\s*\.kk-toc\s*\{([^}]*)\}/u.exec(css)?.[1] ?? '';
      expect(toc).not.toMatch(/border/u);
      expect(toc).toMatch(/margin:\s*var\(--space-xl\) 0 0/u);
      // .kk-issue: one rule plus its one media-query override, as before
      expect(css.match(/(?:^|\}|\{)\s*\.kk-issue\s*\{/gu)).toHaveLength(2);
      const templates = resolve(THEMES_DIR, 'kiezkicker', 'templates');
      const blog = await readFile(
        resolve(templates, 'blog-index.html'),
        'utf-8',
      );
      expect(blog).not.toMatch(/kk-toc|kk-issue/u);
      for (const name of ['homepage.html', 'gallery-index.html']) {
        const other = await readFile(resolve(templates, name), 'utf-8');
        expect(other, name).not.toMatch(/kk-posts/u);
      }
      const $ = await page(site, 'photography/index.html');
      expect($('ol.kk-toc')).toHaveLength(1);
    }, 60_000);

    it('sets section headings as label tape and typewriter lines', async () => {
      const site = await buildKk();
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      const rule = (selector: string): string => {
        const escaped = selector.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
        const all = [
          ...css.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, 'gu')),
        ];
        return all.at(-1)?.[1] ?? '';
      };
      const h2 = rule('.post-body h2,\n.page-body h2');
      expect(h2).toMatch(/font-family:\s*var\(--kk-font-body\)/u);
      expect(h2).toMatch(/text-transform:\s*uppercase/u);
      expect(h2).toMatch(/letter-spacing:\s*0\.18em/u);
      expect(h2).toMatch(/background:\s*var\(--kk-ink\)/u);
      expect(h2).toMatch(/color:\s*var\(--kk-paper\)/u);
      expect(h2).toMatch(/clip-path:\s*polygon\(/u);
      expect(h2).toMatch(/display:\s*inline-block/u);
      expect(h2).toMatch(/max-width:\s*100%/u);
      expect(h2).toMatch(/overflow-wrap:\s*anywhere/u);
      const h3 = rule('.post-body h3,\n.page-body h3');
      expect(h3).toMatch(/font-family:\s*var\(--kk-font-type\)/u);
      expect(h3).toMatch(/text-transform:\s*none/u);
      const arrow = rule('.post-body h3::before,\n.page-body h3::before');
      expect(arrow).toMatch(/content:\s*'\\25B8\\00a0'/u);
      expect(arrow).toMatch(/color:\s*var\(--kk-red-text\)/u);
      // a link inside the tape keeps the tape's readable colours
      const link = rule('.post-body h2 a,\n.page-body h2 a');
      expect(link).toMatch(/color:\s*inherit/u);
      expect(link).toMatch(/background-image:\s*none/u);
    }, 60_000);

    it('pastes photos in posts as taped prints', async () => {
      const site = await buildKk();
      const css = (
        await readFile(
          resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
          'utf-8',
        )
      ).replace(/\/\*[\s\S]*?\*\//gu, '');
      const rule = (selector: string, within = css): string => {
        const escaped = selector.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
        const all = [
          ...within.matchAll(
            new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`, 'gu'),
          ),
        ];
        return all.at(-1)?.[1] ?? '';
      };
      // no ink box any more: the print lies on the page
      const card = rule('.post-body .photo-card,\n.page-body .photo-card');
      expect(card).toMatch(/border:\s*0/u);
      expect(card).toMatch(/background:\s*none/u);
      expect(card).toMatch(/box-shadow:\s*none/u);
      // the print and its caption centre as one column, as wide as the photo
      expect(rule('.photo-card a')).toMatch(/display:\s*grid/u);
      expect(rule('.photo-card a')).toMatch(/justify-content:\s*center/u);
      const print = rule('.photo-card__image');
      // a bright print edge as a ring around a frosted sheet: photos keep
      // their print look in both modes, while transparent parts of a picture
      // show the sheet (the page blurred, tinted with the mode's own paper)
      // and never turn into a bright block in Flutlicht
      const frosted = (body: string): void => {
        expect(body).toMatch(/padding:\s*0\.4rem/u);
        expect(body).toMatch(/inset 0 0 0 0\.4rem var\(--kk-print\)/u);
        expect(body).toMatch(
          /background:\s*color-mix\(in srgb, var\(--kk-paper-light\) 55%, transparent\)/u,
        );
        expect(body).toMatch(/-webkit-backdrop-filter:\s*blur\(6px\)/u);
        expect(body).toMatch(/(?:^|[;\s])backdrop-filter:\s*blur\(6px\)/u);
      };
      frosted(print);
      expect(print).toMatch(/box-shadow:/u);
      // the caption title is a red label-maker strip
      const title =
        [...css.matchAll(/(?:^|\})\s*\.photo-card__title\s*\{([^}]*)\}/gu)].at(
          -1,
        )?.[1] ?? '';
      expect(title).toMatch(/background:\s*var\(--kk-red\)/u);
      expect(title).toMatch(/color:\s*var\(--kk-on-red\)/u);
      // two strips of torn tape across the top corners of the print
      const tape =
        /\.photo-card__image::before,\s*\.photo-card__image::after,[^{]*\{([^}]*)\}/u.exec(
          css,
        )?.[1] ?? '';
      expect(tape).toMatch(/background:\s*var\(--kk-tape-strong\)/u);
      expect(tape).toMatch(/clip-path:\s*polygon\(/u);
      expect(css).toMatch(/\.photo-card__image::before\s*\{[^}]*rotate:\s*-/u);
      expect(css).toMatch(/\.photo-card__image::after\s*\{[^}]*rotate:\s*\d/u);
      // portraits: the height is capped, the print shrinks to the photo
      const img = rule('.photo-card__image img');
      expect(img).toMatch(/max-height:/u);
      expect(img).toMatch(/width:[^;]*var\(--photo-ratio\)/u);
      // plain Markdown images become taped prints too
      // room above for the tape, which would otherwise cover the text
      expect(rule('.post-body p:has(> img),\n.page-body p:has(> img)')).toMatch(
        /margin-block:\s*var\(--space-xl\)/u,
      );
      const plain = rule(
        '.post-body p:has(> img) img,\n.page-body p:has(> img) img',
      );
      frosted(plain);
      expect(plain).toMatch(/max-height:/u);
      // ...with the same tape: the paragraph's pseudo-elements share the rule
      expect(css).toMatch(
        /\.photo-card__image::after,\s*\.post-body p:has\(> img\)::before,[^{]*\{[^}]*var\(--kk-tape-strong\)/u,
      );
      // smaller tape on phones, so nothing sticks out of the window
      const narrow = [
        ...css.matchAll(/@media \(max-width: 60em\) \{([\s\S]*?)\n\}/gu),
      ]
        .map((m) => m[1] ?? '')
        .join('\n');
      expect(narrow).toMatch(/\.photo-card__image::before[^{]*\{[^}]*width:/u);
      // both tokens exist in light and in both Flutlicht blocks
      for (const token of ['--kk-print', '--kk-tape-strong']) {
        expect(css.split(`${token}:`).length - 1).toBeGreaterThanOrEqual(3);
      }
    }, 60_000);
  });
});

describe('phones: quiet zine, contact sheets', () => {
  let built: Promise<FixtureBuild> | undefined;
  const site = (): Promise<FixtureBuild> => (built ??= buildKk());

  it('turns every photo grid into a contact sheet on phones', async () => {
    const css = await kkCss(await site());
    const phone = phoneCss(css);
    // two columns, edge to edge, on the dark strip
    expect(phone).toMatch(
      /\.gallery-grid,\s*\.gallery-grid--masonry\s*\{[^}]*grid-template-columns:\s*repeat\(2, 1fr\)/u,
    );
    expect(phone).toMatch(
      /\.gallery-grid\s*\{[^}]*margin-inline:\s*calc\(-1 \* var\(--space-lg\)\)[^}]*background:[^;]*var\(--kk-contact\)/u,
    );
    expect(phone).toMatch(/\.gallery-grid\s*\{[^}]*gap:\s*4px/u);
    // no frame, paper, tilt or tape on thumbnails; no caption labels
    expect(phone).toMatch(
      /\.gallery-item\.kk-thumb\s*\{[^}]*border:\s*0;[^}]*background:\s*none;[^}]*box-shadow:\s*none;[^}]*padding:\s*0;[^}]*transform:\s*none/u,
    );
    expect(phone).toMatch(
      /\.gallery-item\.kk-thumb:nth-child\(n\)\s*\{[^}]*transform:\s*none/u,
    );
    expect(phone).toMatch(
      /\.gallery-item\.kk-thumb::before\s*\{[^}]*content:\s*none/u,
    );
    expect(phone).toMatch(/\.kk-thumb__labels\s*\{[^}]*display:\s*none/u);
    // masonry stays tight: 4px instead of 2.75rem below each card
    expect(phone).toMatch(
      /\.gallery-grid--masonry \.gallery-item\.kk-thumb\s*\{[^}]*margin-bottom:\s*4px/u,
    );
    // focus stays visible without the paper card
    expect(phone).toMatch(
      /\.gallery-item\.kk-thumb:focus-visible\s*\{[^}]*outline:/u,
    );
    // one token, light :root only; nothing of this outside the phone block
    expect(css.split('--kk-contact:').length - 1).toBe(1);
    expect(outsidePhone(css)).not.toMatch(
      /var\(--kk-contact\)|var\(--kk-edge-print\)|KONTAKTBOGEN|counter\(frame\)/u,
    );
  }, 60_000);

  it('puts the homepage text before the galleries on phones only', async () => {
    const css = await kkCss(await site());
    const phone = phoneCss(css);
    // the cover's parts are ordered together with the text beside it
    expect(phone).toMatch(
      /main:has\(> \.kk-cover\)\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column/u,
    );
    expect(phone).toMatch(/\.kk-cover\s*\{\s*display:\s*contents/u);
    expect(phone).toMatch(/\.kk-contents\s*\{\s*order:\s*1/u);
    expect(phone).toMatch(/\.kk-cover ~ \.content\s*\{\s*order:\s*2/u);
    expect(outsidePhone(css)).not.toMatch(/\.kk-cover\s*\{[^}]*contents/u);
    // double lines from edge to edge: above the galleries and the recent shots
    expect(phone).toMatch(
      /\.kk-contents\s*\{[^}]*margin:\s*0;[^}]*border-top:\s*3px double/u,
    );
    expect(phone).toMatch(
      /\.recent-shots__header\s*\{[^}]*margin-inline:\s*calc\(-1 \* var\(--space-lg\)\)/u,
    );
  }, 60_000);

  it('edges the contact sheet like a strip of film', async () => {
    const css = await kkCss(await site());
    const phone = phoneCss(css);
    const rule = (sel: RegExp): string =>
      phone.match(new RegExp(`${sel.source}\\s*\\{([^}]*)\\}`, 'u'))?.[1] ?? '';
    // sprocket holes top and bottom, a DX code and grain: all drawn in
    // the strip's background, so no markup and no grid cells
    const strip = rule(/\n\s*\.gallery-grid/u);
    expect(strip.split('data:image/svg+xml').length - 1).toBe(3);
    expect(strip).toMatch(/var\(--kk-contact\)\s*;/u);
    expect(strip).not.toContain('#'); // '#' in data URLs cuts them off
    expect(strip).toMatch(/counter-reset:\s*frame/u);
    // the edge print: decorative, so screen readers skip it
    const print = rule(/\.gallery-grid::before/u);
    expect(print).toMatch(
      /content:\s*'[^']*KONTAKTBOGEN[^']*KIEZ 400[^']*'\s*\/\s*''/u,
    );
    expect(print).toMatch(/position:\s*absolute/u);
    expect(print).toMatch(/inset-inline:\s*0;[^}]*text-align:\s*center/u);
    expect(print).toMatch(/overflow:\s*hidden/u);
    expect(print).toMatch(/color:\s*var\(--kk-edge-print\)/u);
    // a number on every frame, counted in reading order
    expect(rule(/\.gallery-item\.kk-thumb/u)).toMatch(
      /counter-increment:\s*frame/u,
    );
    expect(rule(/\.gallery-item\.kk-thumb::after/u)).toMatch(
      /content:\s*'\\25B8 ' counter\(frame\)\s*\/\s*''/u,
    );
    // one token, the same in both modes
    expect(css.split('--kk-edge-print:').length - 1).toBe(1);
  }, 60_000);

  it('keeps the ball beside the burger, outside the menu', async () => {
    const built = await site();
    const $ = await page(built, 'index.html');
    // its own item right of the burger, so Flutlicht is one tap away on
    // phones; on wider screens the burger is hidden and the ball follows
    // the menu links as before
    expect($('.site-nav .theme-toggle').length).toBe(0);
    const header = $('header.site-header').children().toArray();
    const classes = header.map((el) => $(el).attr('class') ?? '');
    expect(classes.slice(-2)).toEqual(['nav-toggle', 'theme-toggle']);
    const css = await kkCss(built);
    // nothing styles a ball inside the menu any more
    expect(css).not.toMatch(/\.site-nav(?:\.is-open)? \.theme-toggle/u);
    // the menu links are 1.5rem apart, header items 1rem: the ball makes
    // up the difference, so on wider screens it stays where it was
    expect(css).toMatch(
      /@media \(min-width: 48em\) \{[^@]*?\.theme-toggle\s*\{[^}]*margin-left:\s*calc\(var\(--space-lg\) - var\(--space-md\)\)/u,
    );
  }, 60_000);

  it('gives a single photo the whole sheet on phones', async () => {
    const phone = phoneCss(await kkCss(await site()));
    // one photo next to an empty dark frame looks like a failed load
    expect(phone).toMatch(
      /\.gallery-grid:has\(> \.gallery-item:only-child\)\s*\{[^}]*grid-template-columns:\s*1fr/u,
    );
    // masonry measures 4px rows with no gap; the strip's gap must not
    // reach between those rows
    expect(phone).toMatch(/\.gallery-grid--masonry\s*\{[^}]*row-gap:\s*0/u);
  }, 60_000);

  it('asks phones for thumbnails at half the window width', async () => {
    const $ = await page(await site(), 'photography/test-gallery/index.html');
    const sizes = $('.gallery-item.kk-thumb img').first().attr('sizes');
    // two columns up to 64em, three beyond: never the full window
    expect(sizes).toBe('(max-width: 63.999em) 50vw, 33vw');
  }, 60_000);

  it('sets the cover hero edge to edge with a typed caption on phones', async () => {
    const phone = phoneCss(await kkCss(await site()));
    // the cover's box, and with it its side padding, is gone on phones
    expect(phone).toMatch(
      /\.kk-cover__hero\s*\{[^}]*margin:\s*0 0 var\(--space-lg\)/u,
    );
    expect(phone).toMatch(
      /\.kk-cover \.hero__image\s*\{[^}]*border:\s*0;[^}]*box-shadow:\s*none/u,
    );
    // the NEU! sticker and the cover price go together: one rule hides both
    expect(phone).toMatch(
      /\.kk-cover__new,\s*\.kk-subline__price\s*\{[^}]*display:\s*none/u,
    );
    // the two cut-outs become a typewritten caption, centred under the
    // full-width photo: the title, then place and year on their own line
    expect(phone).toMatch(
      /\.kk-cover__headline\s*\{[^}]*display:\s*block;[^}]*padding-inline:\s*var\(--space-lg\);[^}]*text-align:\s*center/u,
    );
    expect(phone).toMatch(
      /\.kk-cover__headline \.kk-cut\s*\{[^}]*font-family:\s*var\(--kk-font-type\)[^}]*background:\s*none[^}]*transform:\s*none/u,
    );
    expect(phone).toMatch(
      /\.kk-cover__headline \.kk-cut--light\s*\{[^}]*display:\s*block/u,
    );
    // the intro keeps the author's highlights
    expect(phone).not.toMatch(/\.homepage-intro u\s*\{/u);
    // the phone section wins by order, never by force
    expect(phone).not.toContain('!important');
  }, 60_000);

  it('shows the photo page as photo plus a plain list on phones', async () => {
    const built = await site();
    const phone = phoneCss(await kkCss(built));
    // photo: no frame, one strip of tape kept
    expect(phone).toMatch(
      /\.photo-detail__image img\s*\{[^}]*border:\s*0;[^}]*box-shadow:\s*none/u,
    );
    expect(phone).toMatch(
      /\.photo-detail__image::after\s*\{[^}]*content:\s*none/u,
    );
    expect(phone).not.toMatch(
      /\.photo-detail__image::before\s*\{[^}]*content:\s*none/u,
    );
    // through the shared size, so title and card stay in step
    expect(phone).toMatch(
      /\.photo-detail__body\s*\{[^}]*--kk-detail-title-size:\s*1\.9rem/u,
    );
    // the card becomes a plain list, field names kept (it never tilts,
    // see "keeps the index card straight")
    expect(phone).toMatch(
      /\.kk-card\s*\{[^}]*background:\s*none;[^}]*border:\s*0;[^}]*box-shadow:\s*none;[^}]*padding:\s*0/u,
    );
    expect(phone).toMatch(/\.kk-card::before\s*\{[^}]*content:\s*none/u);
    expect(phone).toMatch(
      /\.kk-card \.photo-meta li\s*\{[^}]*border-bottom:\s*1px dashed var\(--kk-rule\)/u,
    );
    expect(phone).not.toMatch(/\.photo-meta__label\s*\{[^}]*display:\s*none/u);
    expect(phone).toMatch(/\.kk-card \.kk-stamp\s*\{[^}]*display:\s*none/u);
    // the tags row shows its field name like the others
    expect(phone).toMatch(
      /\.kk-card \.photo-meta__tags-row \.photo-meta__label\s*\{[^}]*position:\s*static;[^}]*width:\s*auto;[^}]*height:\s*auto;[^}]*clip:\s*auto/u,
    );
    // stickers flat
    expect(phone).toMatch(
      /\.kk-card \.photo-meta__tags \.tag\.kk-sticker\s*\{[^}]*transform:\s*none;[^}]*box-shadow:\s*none/u,
    );
    // every field keeps its name
    const $ = await page(
      built,
      'photography/test-gallery/test-photo/index.html',
    );
    const rows = $('.kk-card .photo-meta li');
    expect(rows.length).toBeGreaterThanOrEqual(5);
    expect($('.kk-card .photo-meta li .photo-meta__label').length).toBe(
      rows.length,
    );
  }, 60_000);

  it('calms the blog index on phones', async () => {
    const phone = phoneCss(await kkCss(await site()));
    expect(phone).toMatch(
      /\.kk-lead__photo\s*\{[^}]*background:\s*none;[^}]*border:\s*0;[^}]*padding:\s*0;[^}]*box-shadow:\s*none;[^}]*transform:\s*none/u,
    );
    // the strip of tape stays
    expect(phone).not.toMatch(
      /\.kk-lead__photo::before\s*\{[^}]*content:\s*none/u,
    );
    // flat stickers; the same weight as the tilted even ones, so order wins
    expect(phone).toMatch(
      /\.kk-lead \.kk-sticker,\s*\.kk-posts \.kk-sticker\s*\{[^}]*transform:\s*none;[^}]*box-shadow:\s*none/u,
    );
  }, 60_000);
});

describe('reduced motion', () => {
  it('shows everything in its final state at once (obscura-bp5z)', async () => {
    const css = mediaBlocks(
      await kkCss(await buildKk()),
      '@media (prefers-reduced-motion: reduce) {',
    );
    expect(css).toMatch(/html \{\s*scroll-behavior: auto/u);
    for (const kind of ['animation', 'transition']) {
      expect(css).toContain(`${kind}-duration: 0.01ms !important`);
      expect(css).toContain(`${kind}-delay: 0s !important`);
    }
  });
});

describe('tags without a page', () => {
  it('are a sticker that is not stuck on: paper, dim outline, no shadow', async () => {
    const css = await readFile(
      resolve(import.meta.dirname, '../assets/css/style.css'),
      'utf8',
    );
    const rule =
      /\.kk-sticker\.tag--no-page\s*\{([^}]*)\}/u.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/background:\s*var\(--kk-paper\)/u);
    expect(rule).toMatch(/(?:^|[\s;])color:\s*var\(--kk-ink-dim\)/u);
    expect(rule).toMatch(/border-color:\s*var\(--kk-ink-dim\)/u);
    expect(rule).toMatch(/box-shadow:\s*none/u);
    expect(css).not.toMatch(/\.tag--no-page[^{]*:hover/u);
  });

  it('wrap in a card like the stickers that link', async () => {
    const css = await readFile(
      resolve(import.meta.dirname, '../assets/css/style.css'),
      'utf8',
    );
    expect(css).toContain('.kk-card .photo-meta__tags .tag.kk-sticker {');
    expect(css).not.toContain('.kk-card .photo-meta__tags a.tag.kk-sticker {');
  });
});
