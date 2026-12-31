/**
 * The theme contract: checks every built-in theme must pass. Themes are
 * discovered from themes/*\/manifest.yaml, so a new theme is tested here
 * without touching this file.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import * as cheerio from 'cheerio';
import {
  REQUIRED_TEMPLATES,
  builtinThemes,
  buildFixtureWithTheme,
  removeWorkDir,
  themeDir,
  type FixtureBuild,
} from './helpers/themes.js';
import { obscuraVersion } from '../src/obscura-version.js';

const BASE_URL = 'https://test.example.com';

/** Sidecar text that tries to break out of a <script> block (obscura-u8mz). */
const HOSTILE_CAPTION =
  'Fine </script><img src="x" onerror="alert(1)"> & <b>bold</b>';
const HOSTILE_TITLE = 'Title </SCRIPT><script>alert(2)</script>';

/** A default photographer that needs escaping in an attribute. */
const PHOTOGRAPHER = 'Jane "JR" Roe & Co';

/** As much of a DOM element as the lightbox scripts use. */
class FakeElement {
  readonly attributes = new Map<string, string>();
  readonly children: FakeElement[] = [];
  readonly style = { setProperty: (): void => undefined };
  readonly classList = {
    add: (name: string): void => {
      this.className += ` ${name}`;
    },
    toggle: (): void => undefined,
  };
  className = '';
  innerHTML = '';
  textContent = '';

  constructor(attributes: Readonly<Record<string, string>> = {}) {
    for (const [name, value] of Object.entries(attributes)) {
      this.setAttribute(name, value);
    }
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  appendChild(child: FakeElement): void {
    this.children.push(child);
  }

  querySelector(): FakeElement | null {
    return this.children[0] ?? null;
  }

  remove(): void {
    // nothing to take it out of
  }
}

interface OpenLightbox {
  readonly dialog: FakeElement;
  readonly parts: readonly FakeElement[];
  /** Shows the photo at this index, as the arrow keys do. */
  readonly show: (index: number) => void;
}

/** Runs a theme's lightbox script and clicks the first of these photos. */
async function openLightbox(
  theme: string,
  photos: readonly { readonly title: string; readonly alt: string }[],
): Promise<OpenLightbox> {
  const dialog = new FakeElement();
  const parts: FakeElement[] = [];
  const handlers = new Map<string, (() => void)[]>();
  const emit = (event: string): void => {
    handlers.get(event)?.forEach((handler) => {
      handler();
    });
  };
  let show: ((index: number) => void) | undefined;

  class FakePhotoSwipe {
    readonly element = dialog;
    readonly ui = {
      registerElement: (part: { onInit: (el: FakeElement) => void }): void => {
        const el = new FakeElement();
        parts.push(el);
        part.onInit(el);
      },
    };
    currIndex: number;
    currSlide: { readonly data: unknown } | undefined;

    constructor(
      readonly options: {
        readonly dataSource: readonly unknown[];
        readonly index: number;
      },
    ) {
      this.currIndex = options.index;
    }

    on(event: string, handler: () => void): void {
      handlers.set(event, [...(handlers.get(event) ?? []), handler]);
    }

    init(): void {
      emit('uiRegister');
      show = (index): void => {
        this.currIndex = index;
        this.currSlide = { data: this.options.dataSource[index] };
        emit('change');
      };
      show(this.options.index);
    }
  }

  const items = photos.map(({ title, alt }) => {
    const item = new FakeElement({ 'data-pswp-title': title });
    item.appendChild(new FakeElement({ alt }));
    return item;
  });
  let click: ((event: unknown) => void) | undefined;
  const grid = {
    getAttribute: (): null => null,
    querySelectorAll: (): readonly FakeElement[] => items,
    addEventListener: (_: string, handler: (event: unknown) => void): void => {
      click = handler;
    },
  };
  runInNewContext(
    await readFile(
      resolve(themeDir(theme), 'assets', 'js', 'lightbox.js'),
      'utf-8',
    ),
    {
      window: {
        innerWidth: 1280,
        innerHeight: 800,
        matchMedia: () => ({ matches: false }),
      },
      document: {
        readyState: 'complete',
        body: new FakeElement(),
        querySelectorAll: () => [grid],
        createElement: () => new FakeElement(),
        createTextNode: () => new FakeElement(),
      },
      PhotoSwipe: FakePhotoSwipe,
    },
  );
  click?.({
    target: { closest: () => items[0] },
    preventDefault: () => undefined,
  });
  if (!show) throw new Error('the lightbox did not open');
  return { dialog, parts, show };
}

async function filesUnder(dir: string, ext: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name.endsWith(ext))
    .map((e) => resolve(e.parentPath, e.name));
}

async function load(
  distDir: string,
  page: string,
): Promise<cheerio.CheerioAPI> {
  return cheerio.load(await readFile(resolve(distDir, page), 'utf-8'));
}

/** The text of a meta value row whose label is exactly `label`. */
function metaRow(
  $: cheerio.CheerioAPI,
  label: string,
): cheerio.Cheerio<never> | undefined {
  const match = $('.photo-meta__label')
    .filter((_, el) => $(el).text().trim() === label)
    .first();
  if (match.length === 0) return undefined;
  return match
    .parent()
    .find('.photo-meta__value')
    .first() as cheerio.Cheerio<never>;
}

describe.each(builtinThemes())('theme contract: %s', (theme) => {
  let site: FixtureBuild;
  let subPathSite: FixtureBuild;
  let htmlFiles: string[];

  beforeAll(async () => {
    // The post-assets photo is hidden (listed: false, obscura-cgf1), with a
    // tag and a location that have no page, and a tag that differs from a
    // listed one only in case. A post embeds it.
    site = await buildFixtureWithTheme(theme, {
      prepare: async (workDir) => {
        const sidecar = resolve(
          workDir,
          'site/content/photos/post-assets/post-asset-01.yaml',
        );
        const yaml = (await readFile(sidecar, 'utf8')).replace(
          /^tags:\n(?: {2}- .*\n)*/mu,
          'tags:\n  - Test\n  - private-client\n',
        );
        await writeFile(
          sidecar,
          `${yaml}location: Secret Place\nlisted: false\n`,
        );
        await writeFile(
          resolve(workDir, 'site/content/posts/hidden-embed.md'),
          '---\ntitle: Hidden Embed\ndate: 2024-01-02\ntags: []\n---\n\n{{< photo "post-assets/post-asset-01" >}}\n',
        );
        // Without a summary, the feed makes an excerpt (obscura-tfa5)
        await writeFile(
          resolve(workDir, 'site/content/posts/no-summary.md'),
          '---\ntitle: No Summary\ndate: 2024-01-03\n---\n\nA **bold** [link](https://example.com) & more.\n\n{{< photo "post-assets/post-asset-01" >}}\n\nWrite `{{< photo "no-such/photo" >}}`.\n',
        );
        await writeFile(
          resolve(workDir, 'site/content/posts/with-summary.md'),
          '---\ntitle: With Summary\ndate: 2024-01-04\nsummary: My own words\n---\n\nThe text.\n',
        );
      },
    });
    // The second build also sets a language, to check themes use it, and
    // gives the photo a caption and title that try to break out of a script.
    subPathSite = await buildFixtureWithTheme(theme, {
      siteYaml: {
        base_url: `${BASE_URL}/sub/`,
        language: 'de-CH',
        default_photographer: PHOTOGRAPHER,
      },
      prepare: async (workDir) => {
        // The gallery overview's own text, which recovery reads back
        await writeFile(
          resolve(workDir, 'site/content/photos/index.md'),
          'Steal from anywhere.\n',
        );
        const sidecar = resolve(
          workDir,
          'site/content/photos/test-gallery/test-photo.yaml',
        );
        const yaml = await readFile(sidecar, 'utf8');
        await writeFile(
          sidecar,
          yaml
            .replace(/^title: .*$/mu, `title: ${JSON.stringify(HOSTILE_TITLE)}`)
            .replace(
              /^caption: .*$/mu,
              `caption: ${JSON.stringify(HOSTILE_CAPTION)}`,
            ),
        );
      },
    });
    htmlFiles = await filesUnder(site.distDir, '.html');
  }, 120_000);

  afterAll(async () => {
    await removeWorkDir(site.workDir);
    await removeWorkDir(subPathSite.workDir);
  });

  it('has every required template', () => {
    for (const template of REQUIRED_TEMPLATES) {
      expect(
        existsSync(resolve(themeDir(theme), 'templates', template)),
        template,
      ).toBe(true);
    }
  });

  describe('is one self-contained folder (ADR-020)', () => {
    it('has a README', () => {
      expect(existsSync(resolve(themeDir(theme), 'README.md'))).toBe(true);
    });

    it('keeps its own tests in tests/', async () => {
      const misplaced = (await filesUnder(themeDir(theme), '.test.ts'))
        .map((file) => relative(themeDir(theme), file))
        .filter((file) => !file.startsWith('tests/'));
      expect(misplaced).toEqual([]);
    });

    it('ships neither its tests nor its README', async () => {
      // Notes inside assets/ (e.g. fonts/README.md) may ship; the theme's
      // own README.md beside manifest.yaml must not.
      const shipped = (await filesUnder(site.distDir, '.ts')).map((file) =>
        relative(site.distDir, file),
      );
      expect(shipped).toEqual([]);
      expect(
        existsSync(resolve(site.distDir, 'assets', 'theme', 'README.md')),
      ).toBe(false);
    });
  });

  it('keeps sidecar text inside its script block (obscura-u8mz)', async () => {
    const html = await readFile(
      resolve(
        subPathSite.distDir,
        'photography/test-gallery/test-photo/index.html',
      ),
      'utf8',
    );
    const $ = cheerio.load(html);
    expect($('img[src="x"]').length).toBe(0);
    expect(html).not.toMatch(/<\/script><img/iu);
    expect(html).not.toMatch(/<script>alert/iu);
    const blocks = $('script[type="application/ld+json"]');
    expect(blocks.length).toBe(1);
    const data = JSON.parse(blocks.text()) as Record<string, unknown>;
    expect(data['description']).toBe(HOSTILE_CAPTION);
    expect(data['name']).toBe(HOSTILE_TITLE);
  });

  it('builds successfully', () => {
    expect(site.result.success).toBe(true);
    expect(subPathSite.result.success).toBe(true);
  });

  it('renders every sitemap URL, the 404 page and the feed', async () => {
    const $ = cheerio.load(
      await readFile(resolve(site.distDir, 'sitemap.xml'), 'utf-8'),
      { xml: true },
    );
    const locs = $('url > loc')
      .map((_, el) => $(el).text().trim())
      .get();
    expect(locs.length).toBeGreaterThan(0);
    for (const loc of locs) {
      const path = decodeURI(loc.slice(BASE_URL.length));
      expect(
        existsSync(resolve(site.distDir, '.' + path, 'index.html')),
        loc,
      ).toBe(true);
    }
    expect(existsSync(resolve(site.distDir, '404.html'))).toBe(true);
    expect(existsSync(resolve(site.distDir, 'feed.xml'))).toBe(true);
  });

  it('describes posts in the feed in plain text (obscura-tfa5)', async () => {
    const $ = cheerio.load(
      await readFile(resolve(site.distDir, 'feed.xml'), 'utf-8'),
      { xml: true },
    );
    const description = (title: string): string =>
      $('item')
        .filter((_, el) => $(el).children('title').text() === title)
        .children('description')
        .text();
    expect(description('No Summary')).toBe(
      'A bold link & more. Write {{< photo "no-such/photo" >}}.',
    );
    expect(description('With Summary')).toBe('My own words');
  });

  it('emits the generator tag on every page', async () => {
    for (const file of htmlFiles) {
      const $ = cheerio.load(await readFile(file, 'utf-8'));
      const meta = $('meta[name="generator"]');
      const where = relative(site.distDir, file);
      expect(meta.attr('content') ?? '', where).toMatch(/^Obscura /u);
      expect(meta.attr('data-theme'), where).toBe(theme);
      expect(meta.attr('data-version') ?? '', where).not.toBe('');
    }
  });

  it('names the default photographer in the generator tag, if there is one (obscura-1ux5)', async () => {
    for (const [build, expected] of [
      [site, undefined],
      [subPathSite, PHOTOGRAPHER],
    ] as const) {
      for (const file of await filesUnder(build.distDir, '.html')) {
        const $ = cheerio.load(await readFile(file, 'utf-8'));
        expect(
          $('meta[name="generator"]').attr('data-default-photographer'),
          relative(build.distDir, file),
        ).toBe(expected);
      }
    }
  });

  it('shows the Obscura version in the footer, not the build time', async () => {
    const { full } = obscuraVersion(resolve(import.meta.dirname, '..'));
    for (const file of htmlFiles) {
      const $ = cheerio.load(await readFile(file, 'utf-8'));
      const footer = $('footer').text();
      const where = relative(site.distDir, file);
      expect(footer, where).toContain(`Built with Obscura ${full}.`);
      expect(footer, where).not.toMatch(/\d{8}-\d{2}:\d{2}:\d{2}/u);
    }
  });

  it('emits the responsive viewport tag on every page', async () => {
    for (const file of htmlFiles) {
      const $ = cheerio.load(await readFile(file, 'utf-8'));
      expect(
        $('meta[name="viewport"]').attr('content') ?? '',
        relative(site.distDir, file),
      ).toContain('width=device-width');
    }
  });

  it('declares the site language on every page and in the feed', async () => {
    for (const [build, lang] of [
      [site, 'en'],
      [subPathSite, 'de-CH'],
    ] as const) {
      for (const file of await filesUnder(build.distDir, '.html')) {
        const $ = cheerio.load(await readFile(file, 'utf-8'));
        expect($('html').attr('lang'), relative(build.distDir, file)).toBe(
          lang,
        );
      }
      const feed = await readFile(resolve(build.distDir, 'feed.xml'), 'utf-8');
      expect(feed).toContain(`<language>${lang}</language>`);
    }
  });

  it('makes no third-party requests', async () => {
    const isThirdParty = (url: string | undefined): boolean =>
      url !== undefined &&
      /^https?:\/\//u.test(url) &&
      !url.startsWith(BASE_URL);
    for (const file of htmlFiles) {
      const $ = cheerio.load(await readFile(file, 'utf-8'));
      const where = relative(site.distDir, file);
      const urls = [
        ...$('link[href]')
          .map((_, el) => $(el).attr('href'))
          .get(),
        ...$('script[src]')
          .map((_, el) => $(el).attr('src'))
          .get(),
        ...$('img[src]')
          .map((_, el) => $(el).attr('src'))
          .get(),
        ...$('source[srcset]')
          .map((_, el) => $(el).attr('srcset'))
          .get(),
      ];
      // Canonical and alternate links name the site's own URLs, not requests.
      const requested = urls.filter(isThirdParty);
      expect(requested, where).toEqual([]);
    }
    for (const css of await filesUnder(
      resolve(site.distDir, 'assets', 'theme'),
      '.css',
    )) {
      const text = await readFile(css, 'utf-8');
      expect(text, css).not.toMatch(/@import/u);
      expect(text, css).not.toMatch(/url\(\s*['"]?https?:/u);
    }
  });

  it('lets a word too long for its line break instead of widening the page', async () => {
    const css = (
      await readFile(
        resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
        'utf-8',
      )
    ).replace(/\/\*[\s\S]*?\*\//gu, '');
    expect(css).toMatch(
      /(?:^|\n|\})\s*body\s*\{[^}]*overflow-wrap:\s*(?:break-word|anywhere)/u,
    );
  });

  it('uses relative asset URLs in CSS', async () => {
    for (const css of await filesUnder(
      resolve(subPathSite.distDir, 'assets', 'theme'),
      '.css',
    )) {
      const text = await readFile(css, 'utf-8');
      expect(text, css).not.toMatch(/url\(\s*['"]?\//u);
    }
  });

  it("gives the photo page's photo its size, so the page can't jump (obscura-v6x6)", async () => {
    const $ = await load(
      site.distDir,
      'photography/test-gallery/test-photo/index.html',
    );
    const img = $('.photo-detail__image img');
    expect(Number(img.attr('width'))).toBeGreaterThan(0);
    expect(Number(img.attr('height'))).toBeGreaterThan(0);
  });

  it("gives a post's photos their size and ratio, so the text can't jump (obscura-muxk)", async () => {
    const $ = await load(site.distDir, 'blog/hello-world/index.html');
    const img = $('.post-body div.photo-card img');
    const width = Number(img.attr('width'));
    const height = Number(img.attr('height'));
    expect(width).toBeGreaterThan(0);
    expect(height).toBeGreaterThan(0);
    expect(img.attr('style')).toBe(
      `--photo-ratio: ${String(width)} / ${String(height)}`,
    );
  });

  it('adds place and date to the image description of untitled photos (obscura-jwxp)', async () => {
    const untitled = await buildFixtureWithTheme(theme, {
      prepare: async (workDir) => {
        const photos = resolve(workDir, 'site/content/photos');
        for (const sidecar of await filesUnder(photos, '.yaml')) {
          const yaml = (await readFile(sidecar, 'utf8')).replace(
            /^(?:title|location|date):.*\n/gmu,
            '',
          );
          await writeFile(
            sidecar,
            `${yaml}title: Untitled\nlocation: Montreal\ndate: 2024-08-24\n`,
          );
        }
      },
    });
    try {
      const pages = (await filesUnder(untitled.distDir, '.html')).map((f) =>
        relative(untitled.distDir, f),
      );
      const described: string[] = [];
      for (const page of pages) {
        // Covers on the overview stand for the gallery, not for the photo
        if (page === 'photography/index.html') continue;
        const $ = await load(untitled.distDir, page);
        // An empty alt marks a picture as decoration
        for (const el of $('img[srcset]:not([alt=""])').toArray()) {
          expect($(el).attr('alt'), page).toBe(
            'Untitled. Montreal, 24 August 2024.',
          );
          described.push(page);
        }
      }
      expect(described).toEqual(
        expect.arrayContaining([
          'index.html',
          'photography/test-gallery/index.html',
          'photography/test-gallery/test-photo/index.html',
          'tags/test/index.html',
          'locations/montreal/index.html',
          'blog/hello-world/index.html',
        ]),
      );
    } finally {
      await removeWorkDir(untitled.workDir);
    }
  }, 120_000);

  it('names the lightbox and announces each photo to screen readers (obscura-qrbv)', async () => {
    const { dialog, parts, show } = await openLightbox(theme, [
      { title: 'Rain', alt: 'Rain. Berlin, 2024.' },
      { title: 'Snow', alt: '' },
    ]);
    expect(dialog.getAttribute('aria-label')).toBe('Photo viewer');
    expect(dialog.getAttribute('aria-modal')).toBe('true');

    const status = parts.filter((el) => el.getAttribute('role') === 'status');
    expect(status.length).toBe(1);
    expect(status[0]?.textContent).toBe('Photo 1 of 2: Rain. Berlin, 2024.');
    show(1);
    expect(status[0]?.textContent).toBe('Photo 2 of 2: Snow');

    // heard, not seen
    expect(status[0]?.className).toBe('visually-hidden');
    const css = await readFile(
      resolve(themeDir(theme), 'assets', 'css', 'style.css'),
      'utf-8',
    );
    expect(css).toMatch(/\.visually-hidden\s*\{[^}]*position:\s*absolute/u);
  });

  it('never leaves the width of a large photo to the browser (obscura-muxk)', async () => {
    // With width: auto, Chromium and Firefox reserve no space for a photo
    // that hasn't loaded, even if it has width and height attributes.
    const css = (
      await readFile(
        resolve(site.distDir, 'assets/theme/css/style.css'),
        'utf8',
      )
    ).replace(/\/\*[\s\S]*?\*\//gu, '');
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/gu)].filter(
      ([, sel]) => /\.photo-(?:card|detail)\S* img\s*(?:,|$)/u.test(sel ?? ''),
    );
    expect(rules.length).toBeGreaterThan(0);
    for (const [rule] of rules) {
      expect(rule).not.toMatch(/[\s;{]width:\s*auto/u);
    }
  });

  describe('keeps the recovery hooks', () => {
    it('on every page', async () => {
      for (const file of htmlFiles) {
        if (file.endsWith('404.html')) continue;
        const $ = cheerio.load(await readFile(file, 'utf-8'));
        const where = relative(site.distDir, file);
        expect($('header .site-title a').text().trim(), where).toMatch(
          /^Test Site/u,
        );
        expect($('nav.site-nav > a[href]').length, where).toBeGreaterThan(0);
      }
    });

    it('on the homepage', async () => {
      const $ = await load(site.distDir, 'index.html');
      expect($('img.hero__image').length).toBe(1);
    });

    it('on the gallery overview, for its own text', async () => {
      const $ = await load(subPathSite.distDir, 'photography/index.html');
      expect($('.gallery-index-content').text().trim()).toBe(
        'Steal from anywhere.',
      );
    });

    it('on a gallery page', async () => {
      const $ = await load(site.distDir, 'photography/test-gallery/index.html');
      expect($('h1').first().text().trim()).toBe('Test Gallery');
      expect($('.page-subtitle, .gallery-content').length).toBeGreaterThan(0);
    });

    it('on a photo page', async () => {
      const $ = await load(
        site.distDir,
        'photography/test-gallery/test-photo/index.html',
      );
      expect($('.photo-detail__title').first().text().trim()).toBe(
        'Test Photo',
      );
      expect($('.photo-detail__image img[src]').length).toBe(1);
      for (const label of ['Date', 'Camera', 'Location', 'Tags']) {
        expect(metaRow($, label), label).toBeDefined();
      }
      const tags = metaRow($, 'Tags')?.find('a.tag');
      expect(tags?.first().text().trim()).toBe('test');
    });

    it('on a hidden photo\'s page, data-listed="false"', async () => {
      const hidden = await load(
        site.distDir,
        'photography/post-assets/post-asset-01/index.html',
      );
      expect(hidden('.photo-detail[data-listed="false"]').length).toBe(1);
      const listed = await load(
        site.distDir,
        'photography/test-gallery/test-photo/index.html',
      );
      expect(listed('[data-listed]').length).toBe(0);
    });

    it('shows tags and locations without a page unlinked', async () => {
      const $ = await load(
        site.distDir,
        'photography/post-assets/post-asset-01/index.html',
      );
      const tags = metaRow($, 'Tags');
      const texts = (selector: string): string[] =>
        (tags?.find(selector).toArray() ?? []).map((el) => $(el).text().trim());
      expect(texts('span.tag.tag--no-page')).toEqual(['private-client']);
      // Same slug as the listed photo's "test": its page exists
      expect(texts('a.tag')).toEqual(['Test']);
      const location = metaRow($, 'Location');
      expect(location?.text().trim()).toBe('Secret Place');
      expect(location?.find('a').length).toBe(0);

      const listed = await load(
        site.distDir,
        'photography/test-gallery/test-photo/index.html',
      );
      expect(metaRow(listed, 'Location')?.find('a').text().trim()).toBe(
        'Berlin, Germany',
      );
      expect(metaRow(listed, 'Tags')?.find('a.tag').text().trim()).toBe('test');
    });

    it("renders a post's photo card for a hidden photo", async () => {
      const $ = await load(site.distDir, 'blog/hidden-embed/index.html');
      const card = $(
        'div.photo-card a[href*="photography/post-assets/post-asset-01/"]',
      );
      expect(card.length).toBe(1);
    });

    it("renders an unlisted gallery's page, linked from none of its photos", async () => {
      const gallery = await load(
        site.distDir,
        'photography/post-assets/index.html',
      );
      // No previous/next gallery: themes take those from the listed galleries
      expect(gallery('a[href*="photography/test-gallery/"]').length).toBe(0);
      const photo = await load(
        site.distDir,
        'photography/post-assets/post-asset-01/index.html',
      );
      expect(photo('a[href$="photography/post-assets/"]').length).toBe(0);
    });

    it('on a blog post', async () => {
      const $ = await load(site.distDir, 'blog/hello-world/index.html');
      expect($('article h1').first().text().trim()).toBe('Hello World');
      expect($('article time[datetime]').length).toBeGreaterThan(0);
      expect($('.post-body div.photo-card a[href]').length).toBe(1);
      expect($('.post-list__tags .tag').first().text().trim()).toBe('test');
    });

    it('on a simple page', async () => {
      const $ = await load(site.distDir, 'about/index.html');
      expect($('.page-body').length).toBe(1);
    });
  });
});
