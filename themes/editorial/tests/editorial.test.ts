/**
 * Editorial-only behaviour: checks of Editorial's own markup that would not
 * hold for another theme. The theme contract every theme must meet lives in
 * the core's test/theme-contract.test.ts, and core behaviour that merely
 * renders through the default theme stays in test/ (see ADR-020).
 */
import { describe, it, expect, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import sharp from 'sharp';
import { createRenderingEngine } from '../../../src/rendering.js';
import type { SiteConfig } from '../../../src/types.js';
import {
  buildFixtureWithTheme,
  mediaBlocks,
  outsideMedia,
  page,
  removeWorkDir,
  themeCss,
  blend,
  themeDir,
  contrast,
} from '../../../test/helpers/themes.js';
import { openLightbox } from '../../../test/helpers/lightbox.js';

const workDirs: string[] = [];

afterAll(async () => {
  await Promise.all(workDirs.map((d) => removeWorkDir(d)));
});

function makeConfig(overrides: Partial<SiteConfig> = {}): SiteConfig {
  return {
    base_url: 'https://example.com',
    base_path: '',
    title: 'Test Site',
    theme: 'editorial',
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
    ...overrides,
  };
}

const THEME_TEMPLATES = resolve(import.meta.dirname, '..', 'templates');

describe('subtitle template rendering', () => {
  it('renders subtitle in hero when configured', () => {
    const config = makeConfig({ subtitle: 'Landscapes & Portraits' });
    const engine = createRenderingEngine(THEME_TEMPLATES, config);
    const html = engine.env.render('homepage.html', {
      site: config,
      nav_items: [],
      recent_photos: [],
      hero: null,
      current_year: 2026,
    });
    expect(html).toContain(
      '<title>Test Site - Landscapes &amp; Portraits</title>',
    );
    expect(html).toContain('site-title__subtitle');
    expect(html).toContain('Landscapes &amp; Portraits');
  });

  it('renders hero subtitle element inside hero section', () => {
    const config = makeConfig({ subtitle: 'Fine Art' });
    const engine = createRenderingEngine(THEME_TEMPLATES, config);
    const html = engine.env.render('homepage.html', {
      site: config,
      nav_items: [],
      recent_photos: [],
      hero: {
        photo: {
          slug: 'test/photo',
          variants: [],
          metadata: { title: 'Test' },
        },
      },
      current_year: 2026,
    });
    expect(html).toContain('<p class="hero__subtitle">Fine Art</p>');
  });

  it('does not render subtitle elements when not configured', () => {
    const config = makeConfig();
    const engine = createRenderingEngine(THEME_TEMPLATES, config);
    const html = engine.env.render('homepage.html', {
      site: config,
      nav_items: [],
      recent_photos: [],
      hero: null,
      current_year: 2026,
    });
    expect(html).toContain('<title>Test Site</title>');
    expect(html).not.toContain('hero__subtitle');
    expect(html).not.toContain('site-title__subtitle');
    expect(html).not.toContain('site-title__separator');
  });

  it('renders subtitle in nav bar with dash separator', () => {
    const config = makeConfig({ subtitle: 'Portraits' });
    const engine = createRenderingEngine(THEME_TEMPLATES, config);
    const html = engine.env.render('homepage.html', {
      site: config,
      nav_items: [],
      recent_photos: [],
      hero: null,
      current_year: 2026,
    });
    expect(html).toContain('site-title__separator');
    expect(html).toContain(
      '<span class="site-title__subtitle">Portraits</span>',
    );
  });

  it('does not include subtitle in footer copyright', () => {
    const config = makeConfig({ subtitle: 'Portraits' });
    const engine = createRenderingEngine(THEME_TEMPLATES, config);
    const html = engine.env.render('homepage.html', {
      site: config,
      nav_items: [],
      recent_photos: [],
      hero: null,
      current_year: 2026,
    });
    const footerMatch = html.match(/<footer[\s\S]*?<\/footer>/);
    expect(footerMatch).toBeTruthy();
    expect(footerMatch![0]).not.toContain('Portraits');
  });
});

describe('editorial is untouched by the kiezkicker blog contents page', () => {
  it('leaves the editorial blog index without photos', async () => {
    // The fixture post hello-world embeds test-photo; core now passes that
    // photo to every theme's blog index, and editorial must ignore it.
    const site = await buildFixtureWithTheme('editorial');
    workDirs.push(site.workDir);
    const $ = await page(site, 'blog/index.html');
    expect($('.post-list__item')).toHaveLength(1);
    expect($('.post-list img')).toHaveLength(0);
  });
});

describe('the photo page', () => {
  it('keeps the metadata under the text until the screen is 64em wide', async () => {
    // On a tablet in portrait (about 820px) a side column leaves the
    // metadata about 280px, and long values wrap.
    const site = await buildFixtureWithTheme('editorial');
    workDirs.push(site.workDir);
    const css = await themeCss(site);
    expect(mediaBlocks(css, '@media (min-width: 64em) {')).toMatch(
      /\.photo-detail__body\s*\{[^}]*grid-template-columns:\s*minmax\(0, 3fr\) minmax\(0, 2fr\)/u,
    );
    expect(mediaBlocks(css, '@media (min-width: 48em) {')).not.toMatch(
      /\.photo-detail/u,
    );
  });
});

describe('a gallery with photos of every shape', () => {
  const gallery = 'site/content/photos/test-gallery';
  const build = async (): Promise<
    (name: string) => ReturnType<typeof page>
  > => {
    const site = await buildFixtureWithTheme('editorial', {
      prepare: async (workDir) => {
        // Next to the fixture's landscape test-photo
        for (const [name, width, height] of [
          ['a-upright', 80, 120],
          ['z-square', 100, 100],
        ] as const) {
          await sharp({
            create: { width, height, channels: 3, background: '#888888' },
          })
            .jpeg()
            .toFile(resolve(workDir, gallery, `${name}.jpg`));
        }
      },
    });
    workDirs.push(site.workDir);
    return (name) => page(site, `photography/test-gallery/${name}/index.html`);
  };

  it('puts the text beside upright and square photos, sized before they load', async () => {
    const photo = await build();
    const upright = (await photo('a-upright'))('.photo-detail');
    expect(upright.hasClass('photo-detail--upright')).toBe(true);
    expect(upright.attr('style')).toBe('--ratio: 0.6667');
    const square = (await photo('z-square'))('.photo-detail');
    expect(square.hasClass('photo-detail--upright')).toBe(true);
    const landscape = (await photo('test-photo'))('.photo-detail');
    expect(landscape.hasClass('photo-detail--upright')).toBe(false);
  });

  it('links each photo to the ones next to it', async () => {
    const photo = await build();
    const neighbours = async (
      name: string,
    ): Promise<readonly (string | undefined)[]> => {
      const $ = await photo(name);
      return ['prev', 'next'].map((rel) =>
        $(`.photo-detail__nav a[rel="${rel}"]`).attr('href')?.split('/').at(-2),
      );
    };
    // The gallery's order: the fixture photo has a date, the others don't
    expect(await neighbours('test-photo')).toEqual([undefined, 'a-upright']);
    expect(await neighbours('a-upright')).toEqual(['test-photo', 'z-square']);
    expect(await neighbours('z-square')).toEqual(['a-upright', undefined]);
  });
});

describe('title and text above the photos', () => {
  it('share one column, justified only from 48em', async () => {
    const site = await buildFixtureWithTheme('editorial');
    workDirs.push(site.workDir);
    for (const path of ['photography', 'photography/test-gallery']) {
      const $ = await page(site, `${path}/index.html`);
      expect($('h1.page-title--gallery'), path).toHaveLength(1);
    }
    const css = await themeCss(site);
    expect(css).toMatch(
      /\.page-title--gallery,[^{}]*\.gallery-content[^{}]*\{\s*max-width: var\(--content-intro\)/u,
    );
    const justified = /\.gallery-content[^{}]*\{[^{}]*text-align: justify/u;
    expect(mediaBlocks(css, '@media (min-width: 48em)')).toMatch(justified);
    expect(outsideMedia(css, '@media (min-width: 48em)')).not.toMatch(
      justified,
    );
  });
});

describe('small text and links', () => {
  it('can be read on every background, in light and dark mode', () => {
    const css = readFileSync(
      resolve(themeDir('editorial'), 'assets', 'css', 'style.css'),
      'utf-8',
    );
    // Light, dark by system, dark by button: each sets all of these
    const values = (name: string): string[] =>
      [...css.matchAll(new RegExp(`--color-${name}: (#\\w{6});`, 'gu'))].map(
        ([, value = '']) => value,
      );
    const backgrounds = ['bg', 'bg-subtle', 'surface'].map(values);
    for (const name of ['text-secondary', 'text-tertiary', 'highlight']) {
      expect(values(name), name).toHaveLength(3);
      values(name).forEach((color, mode) => {
        for (const background of backgrounds) {
          const below = background[mode] ?? '';
          expect(
            contrast(color, below),
            `${name} ${color} on ${below}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  });
});

describe('the text marker in dark mode', () => {
  it('is filled, and its text and links can be read on it', () => {
    const css = readFileSync(
      resolve(themeDir('editorial'), 'assets', 'css', 'style.css'),
      'utf-8',
    );
    // Dark by system and dark by button; light mode's marker is see-through
    const values = (name: string): string[] =>
      [...css.matchAll(new RegExp(`--color-${name}: (#\\w{6});`, 'gu'))].map(
        ([, value = '']) => value,
      );
    for (const ground of ['marker', 'marker-edge']) {
      expect(values(ground), ground).toHaveLength(2);
      for (const ink of ['marker-text', 'marker-link']) {
        expect(values(ink), ink).toHaveLength(2);
        values(ground).forEach((color, mode) => {
          expect(
            contrast(values(ink)[mode] ?? '', color),
            `${ink} on ${ground}`,
          ).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
  });

  it('has room for the underline of a link, which would be lost below it', () => {
    const css = readFileSync(
      resolve(themeDir('editorial'), 'assets', 'css', 'style.css'),
      'utf-8',
    );
    // Light first, then dark by system and dark by button
    const values = (name: string): number[] =>
      [...css.matchAll(new RegExp(`--marker-${name}: ([\\d.]+)em;`, 'gu'))].map(
        ([, value = '']) => Number(value),
      );
    const [light = 0, ...dark] = values('space-below');
    const [lightOffset = 0, ...darkOffset] = values('underline-offset');
    expect(dark).toHaveLength(2);
    expect(darkOffset).toHaveLength(2);
    expect(Math.min(...dark)).toBeGreaterThan(light);
    expect(Math.max(...darkOffset)).toBeLessThan(lightOffset);
  });
});

describe('the way on', () => {
  it('leads from a post to its tags and back to all posts', async () => {
    const site = await buildFixtureWithTheme('editorial');
    workDirs.push(site.workDir);
    const post = await page(site, 'blog/hello-world/index.html');
    expect(post('.post-list__tags a.tag').attr('href')).toMatch(
      /\/tags\/test\/$/u,
    );
    expect(post('.page-back a').attr('href')).toMatch(/\/blog\/$/u);
    const index = await page(site, 'blog/index.html');
    expect(index('.post-list__tags a.tag')).toHaveLength(1);
  });
});

describe('the layout script', () => {
  it('switches the layout in a browser that blocks storage', async () => {
    const site = await buildFixtureWithTheme('editorial');
    workDirs.push(site.workDir);
    const $ = await page(site, 'photography/test-gallery/index.html');
    const script = $('script')
      .toArray()
      .map((el) => $(el).text())
      .find((text) => text.includes('gallery-layout'));
    const pressed = new Map<string, string>();
    const button = (layout: string): object => ({
      getAttribute: () => layout,
      classList: { toggle: () => undefined },
      setAttribute: (_: string, value: string) => pressed.set(layout, value),
    });
    const buttons = [button('grid'), button('masonry')];
    let click: ((event: unknown) => void) | undefined;
    const blocked = (): never => {
      throw new Error('storage is blocked');
    };
    runInNewContext(script ?? '', {
      document: {
        querySelector: () => null,
        querySelectorAll: (sel: string) =>
          sel === '.layout-btn' ? buttons : [],
        addEventListener: (_: string, handler: (event: unknown) => void) => {
          click = handler;
        },
      },
      window: { addEventListener: () => undefined },
      localStorage: { getItem: blocked, setItem: blocked },
    });
    // Screen readers hear which layout is on
    expect([...pressed]).toEqual([
      ['grid', 'true'],
      ['masonry', 'false'],
    ]);
    click?.({ target: { closest: () => buttons[1] } });
    expect([...pressed]).toEqual([
      ['grid', 'false'],
      ['masonry', 'true'],
    ]);
  });

  it('runs without an error on a page without a photo grid', async () => {
    const site = await buildFixtureWithTheme('editorial');
    workDirs.push(site.workDir);
    const $ = await page(site, 'blog/hello-world/index.html');
    expect($('.gallery-grid')).toHaveLength(0);
    const script = $('script')
      .toArray()
      .map((el) => $(el).text())
      .find((text) => text.includes('gallery-layout'));
    expect(script).toBeDefined();
    // A page as the browser sees it, without a grid and no layout saved yet
    const noop = (): void => undefined;
    const browser = {
      document: {
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener: noop,
      },
      window: { addEventListener: noop },
      localStorage: { getItem: () => null, setItem: noop },
    };
    expect(() => {
      runInNewContext(script ?? '', browser);
    }).not.toThrow();
  });

  it('gives masonry cards their final height before the photos load (obscura-syb2)', async () => {
    // Sized one by one as the photos arrive, the cards below change columns
    // and the page jumps
    const site = await buildFixtureWithTheme('editorial');
    workDirs.push(site.workDir);
    const $ = await page(site, 'photography/test-gallery/index.html');
    const script = $('script')
      .toArray()
      .map((el) => $(el).text())
      .find((text) => text.includes('gallery-layout'));
    const noop = (): void => undefined;
    // A 3:2 photo that hasn't loaded, in a column 300px wide
    const photo = {
      complete: false,
      naturalWidth: 0,
      naturalHeight: 0,
      getAttribute: (name: string) =>
        ({ width: '800', height: '533' })[name] ?? null,
      addEventListener: noop,
    };
    const card = {
      style: { gridRowEnd: '' },
      querySelector: () => photo,
      getBoundingClientRect: () => ({ width: 300 }),
    };
    const grid = {
      classList: { add: noop, toggle: noop },
      getAttribute: () => 'masonry',
      querySelectorAll: () => [card],
    };
    runInNewContext(script ?? '', {
      document: {
        querySelector: () => grid,
        querySelectorAll: (sel: string) =>
          sel === '.gallery-grid' ? [grid] : [],
        addEventListener: noop,
      },
      window: { addEventListener: noop },
      localStorage: { getItem: () => null, setItem: noop },
      getComputedStyle: () => ({ rowGap: '6px' }),
    });
    // 199.9px high in rows of 4px with 6px between them
    expect(card.style.gridRowEnd).toBe('span 21');
  });
});

describe('thumbnails in a photo grid', () => {
  it('carry the size of their photo on every page (obscura-syb2)', async () => {
    const site = await buildFixtureWithTheme('editorial');
    workDirs.push(site.workDir);
    for (const path of [
      'index.html',
      'photography/test-gallery/index.html',
      'tags/test/index.html',
      'locations/berlin-germany/index.html',
    ]) {
      const $ = await page(site, path);
      const thumbs = $('.gallery-grid .gallery-item img').toArray();
      expect(thumbs.length, path).toBeGreaterThan(0);
      for (const img of thumbs) {
        expect(Number($(img).attr('width')), path).toBeGreaterThan(0);
        expect(Number($(img).attr('height')), path).toBeGreaterThan(0);
      }
    }
  });
});

describe('tags without a page', () => {
  it('look like the other tags at rest, without a hover', () => {
    const css = readFileSync(
      resolve(import.meta.dirname, '../assets/css/style.css'),
      'utf8',
    );
    // A plain .tag already has the muted tag colour; only the link hovers
    expect(css).toMatch(/\.tag--no-page\s*\{[^}]*cursor:\s*default/u);
    expect(css).not.toMatch(/\.tag--no-page[^{]*:hover/u);
  });
});

describe('a click on a photo with a modifier key', () => {
  it('is left to the browser, which opens a new tab', async () => {
    const photos = [{ title: 'Rain', alt: '' }];
    for (const key of ['metaKey', 'ctrlKey', 'shiftKey', 'altKey']) {
      await expect(
        openLightbox('editorial', photos, { keys: { [key]: true } }),
        key,
      ).rejects.toThrow('the lightbox did not open');
    }
  });
});

describe('editorial lightbox caption', () => {
  it('ends the line of data with the licence, like one more item', async () => {
    const { parts, show } = await openLightbox('editorial', [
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
      const { parts } = await openLightbox('editorial', [photo], {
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
      resolve(themeDir('editorial'), 'assets', 'css', 'lightbox.css'),
      'utf-8',
    );
    expect(css).toMatch(/\.pswp-caption \{[^}]*white-space:\s*nowrap/u);
    expect(css).not.toMatch(/flex-wrap:\s*wrap/u);
    // the second line is there even without data
    expect(css).toMatch(/grid-template-rows:\s*auto minmax\(1\.25rem, auto\)/u);
  });

  it('can be read on the lightest photo, the licence too', () => {
    const css = readFileSync(
      resolve(themeDir('editorial'), 'assets', 'css', 'lightbox.css'),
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
