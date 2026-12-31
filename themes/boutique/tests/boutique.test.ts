/**
 * Checks that hold for Boutique alone. What every theme must do is in
 * test/theme-contract.test.ts (see ADR-020).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import type * as cheerio from 'cheerio';
import sharp from 'sharp';
import {
  buildFixtureWithTheme,
  contrast,
  mediaBlocks,
  outsideMedia,
  page,
  removeWorkDir,
  themeCss,
  themeDir,
  type FixtureBuild,
} from '../../../test/helpers/themes.js';

const MOUSE = '@media (hover: hover) and (pointer: fine) {';
const HOVER = '@media (hover: hover) {';
const LABELS = /\.gallery-item__text,\s*\.photo-card__info \{[^}]*\}/u;

const builds: FixtureBuild[] = [];

/** The fixture site in Boutique, with a homepage text and post tags of choice. */
async function boutique(
  homepageText?: string,
  postTags?: readonly string[],
): Promise<FixtureBuild> {
  const site = await buildFixtureWithTheme('boutique', {
    prepare: async (workDir) => {
      const content = resolve(workDir, 'site', 'content');
      if (homepageText !== undefined) {
        await writeFile(resolve(content, 'pages', 'index.md'), homepageText);
      }
      if (postTags) {
        const post = resolve(content, 'posts', 'hello-world.md');
        const text = await readFile(post, 'utf-8');
        await writeFile(
          post,
          text.replace('tags:\n  - test\n', `tags: [${postTags.join(', ')}]\n`),
        );
      }
    },
  });
  builds.push(site);
  return site;
}

let site: FixtureBuild;
let css: string;

beforeAll(async () => {
  site = await boutique(undefined, ['test', 'only in posts']);
  css = await themeCss(site);
}, 60_000);

afterAll(async () => {
  await Promise.all(builds.map((b) => removeWorkDir(b.workDir)));
});

describe('the opening of the homepage', () => {
  /** The fixture site with a second photo, 200 by 300 pixels. */
  const withTwoPhotos = async (
    heroImage: string | readonly string[] | undefined,
  ): Promise<cheerio.CheerioAPI> => {
    const build = await buildFixtureWithTheme('boutique', {
      siteYaml: heroImage === undefined ? {} : { hero_image: heroImage },
      prepare: async (workDir) => {
        const gallery = resolve(workDir, 'site/content/photos/test-gallery');
        for (const [name, width, height] of [
          ['upright', 200, 300],
          ['wide', 300, 200],
        ] as const) {
          await sharp({
            create: { width, height, channels: 3, background: '#777' },
          })
            .jpeg()
            .toFile(resolve(gallery, `${name}.jpg`));
        }
      },
    });
    builds.push(build);
    return page(build, 'index.html');
  };

  it('shows both photos of hero_image, sharing the window by their shapes', async () => {
    const $ = await withTwoPhotos([
      'test-gallery/wide',
      'test-gallery/upright',
    ]);
    expect($('.hero--pair .hero__photos > a')).toHaveLength(2);
    expect($('.hero__image').attr('src')).toContain('/wide-');
    expect($('.hero__second-image').attr('src')).toContain('/upright-');
    expect($('.hero').attr('style')).toContain('--ratios: 2.1667');
    expect($('.hero__image').attr('sizes')).toContain('69vw');
    expect($('.hero__second-image').attr('sizes')).toContain('31vw');
    expect($('.hero__second').attr('href')).toContain(
      '/photography/test-gallery/upright/',
    );
  }, 60_000);

  it('shows a single one alone', async () => {
    const $ = await withTwoPhotos('test-gallery/wide');
    expect($('.hero--pair, .hero__second')).toHaveLength(0);
    expect($('.hero__image').attr('src')).toContain('/wide-');
  }, 60_000);

  it('adds an upright photo by itself without the setting', async () => {
    const $ = await withTwoPhotos(undefined);
    expect($('.hero__second-image').attr('src')).toContain('/upright-');
  }, 60_000);

  it('gives phones the length of the longest word, so the title fits', async () => {
    const $ = await page(site, 'index.html');
    expect($('.hero__title').text()).toBe('Test Site');
    expect($('.hero').attr('style')).toContain('--longest-word: 4');
  });
});

describe('the homepage text', () => {
  const LONG = `${'A long statement. '.repeat(20)}\n\nThe rest.\n`;

  it.each([
    ['short', 'A short text.\n', 1, 0],
    ['long', LONG, 2, 0],
    ['with a photo', 'Short. {{< photo "test-photo" >}}\n', 1, 1],
  ])(
    'has a band of its own (%s)',
    async (_case, text, paragraphs, photos) => {
      const $ = await page(await boutique(text), 'index.html');
      expect($('.hero .homepage-intro')).toHaveLength(0);
      expect($('section.prose--intro > p').length).toBeGreaterThanOrEqual(
        paragraphs,
      );
      expect($('.prose--intro .photo-card')).toHaveLength(photos);
    },
    60_000,
  );

  it('uses the full width if it is a single paragraph', () => {
    const wide = mediaBlocks(css, '@media (min-width: 60em) {');
    const statement = /\.prose--intro > p:first-child \{([^}]*)\}/u.exec(css);
    expect(statement?.[1]).toContain('max-width: none;');
    // Only a statement with text after it shares the width
    expect(wide).toMatch(
      /\.prose--intro > p:first-child:not\(:only-child\) \{\s*float: left;/u,
    );
  });

  it('is not missed if there is none', async () => {
    const $ = await page(site, 'index.html');
    expect($('.homepage-intro')).toHaveLength(0);
    expect($('.hero .btn').text()).toBe('View galleries');
  });
});

describe('galleries', () => {
  it.each([
    ['gallery', 'photography/test-gallery/index.html'],
    ['tag', 'tags/test/index.html'],
    ['location', 'locations/berlin-germany/index.html'],
  ])('have one layout and nothing to switch (%s page)', async (_, path) => {
    const $ = await page(site, path);
    expect($('.gallery-grid .gallery-item').length).toBeGreaterThan(0);
    // `npm run recover` reads the attribute as the site's setting
    expect($('[data-default-layout]')).toHaveLength(0);
    expect($('.gallery-layout-toggle, [data-layout]')).toHaveLength(0);
    expect($('.photo-count').text()).toMatch(/^\d+ photos?$/u);
  });

  it('give each photo its shape before it has loaded', async () => {
    const $ = await page(site, 'photography/test-gallery/index.html');
    const item = $('.gallery-item').first();
    const img = item.find('img');
    expect(item.attr('style')).toBe(
      `--ratio: ${img.attr('width') ?? ''} / ${img.attr('height') ?? ''}`,
    );
  });

  it('hand the lightbox caption, readable date and camera', async () => {
    const $ = await page(site, 'photography/test-gallery/index.html');
    const item = $('.gallery-item').first();
    expect(item.attr('data-pswp-caption')).toBe('A photo for testing');
    expect(item.attr('data-pswp-date')).toBe('15 June 2024');
    expect(item.attr('data-pswp-camera')).toBe('Test Camera');
  });

  it('never crop a photo: only the tiles of the blog list do', () => {
    expect(css.match(/[^}]*\{[^}]*object-fit[^}]*\}/gu)).toEqual([
      expect.stringContaining('.post-list__tile .post-list__photo {'),
    ]);
  });
});

describe('title and place of a photo', () => {
  it('appear on it under the mouse and on keyboard focus', () => {
    const mouse = mediaBlocks(css, MOUSE);
    expect(LABELS.exec(mouse)?.[0]).toMatch(
      /position: absolute;[^}]*opacity: 0;/u,
    );
    expect(mouse).toMatch(
      /:is\(\.gallery-item, \.photo-card a\):is\(:hover, :focus-visible\)\s+:is\(\.gallery-item__text, \.photo-card__info\) \{\s*opacity: 1;/u,
    );
  });

  it('stay visible on touch screens', () => {
    const touch = outsideMedia(css, MOUSE);
    for (const rule of touch.matchAll(
      /[^{}]*(?:gallery-item__|photo-card__)[^{}]*\{([^}]*)\}/gu,
    )) {
      expect(rule[1]).not.toMatch(
        /opacity:|absolute|display: none|visibility/u,
      );
    }
  });

  it('follow dark mode', () => {
    const label = LABELS.exec(mediaBlocks(css, MOUSE))?.[0];
    expect(label).toContain('background: var(--color-bg);');
    expect(label).toContain('color: var(--color-text);');
  });
});

describe('posts and pages', () => {
  it('have the same space above a photo as below it', () => {
    const rule =
      /:is\(\.prose, \.page-lead\) > :is\(\.photo-card, p:has\(> img\)\) \{\s*margin-block:/u;
    expect(css).toMatch(rule);
    // after the general rule for paragraphs, which would win otherwise
    expect(css.search(rule)).toBeGreaterThan(css.indexOf('.prose > * + *'));
  });

  it('put a photo narrower than the text in the middle', () => {
    expect(css).toMatch(
      /\.wrap--text \.prose :is\(\.photo-card a, img\) \{\s*margin-inline: auto;/u,
    );
  });
});

describe('the dark mode button', () => {
  interface Press {
    readonly mode: string | null;
    readonly saved: string | null;
    readonly animations: readonly {
      frames: { clipPath: string[] };
      pseudo: string;
    }[];
  }

  /** Presses the button once, in a light page with the button at (1360, 40). */
  async function press(browser: {
    transitions: boolean;
    reducedMotion: boolean;
  }): Promise<Press> {
    let mode: string | null = null;
    let saved: string | null = null;
    let click = (): void => undefined;
    const animations: Press['animations'][number][] = [];
    const root = {
      getAttribute: () => mode,
      setAttribute: (_name: string, value: string) => {
        mode = value;
      },
      animate: (
        frames: { clipPath: string[] },
        options: { pseudoElement: string },
      ) => {
        animations.push({ frames, pseudo: options.pseudoElement });
      },
    };
    const button = {
      addEventListener: (_type: string, handler: () => void) => {
        click = handler;
      },
      getBoundingClientRect: () => ({
        left: 1340,
        top: 20,
        width: 40,
        height: 40,
      }),
    };
    const code = await readFile(
      resolve(themeDir('boutique'), 'assets', 'js', 'site.js'),
      'utf-8',
    );
    runInNewContext(code, {
      document: {
        documentElement: root,
        querySelector: (selector: string) =>
          selector === '.theme-toggle' ? button : null,
        getElementById: () => null,
        ...(browser.transitions && {
          startViewTransition: (apply: () => void) => {
            apply();
            return { ready: Promise.resolve() };
          },
        }),
      },
      window: {
        innerWidth: 1440,
        innerHeight: 900,
        matchMedia: (query: string) => ({
          matches: query.includes('reduced-motion') && browser.reducedMotion,
        }),
      },
      localStorage: {
        setItem: (_key: string, value: string) => {
          saved = value;
        },
      },
    });
    click();
    await new Promise((done) => setTimeout(done, 0));
    return { mode, saved, animations };
  }

  it('floods the page with the new mode, from the button to the far corner', async () => {
    const { mode, saved, animations } = await press({
      transitions: true,
      reducedMotion: false,
    });
    expect([mode, saved]).toEqual(['dark', 'dark']);
    expect(animations).toHaveLength(1);
    expect(animations[0]?.pseudo).toBe('::view-transition-new(root)');
    const [from, to] = animations[0]?.frames.clipPath ?? [];
    expect(from).toBe('circle(0px at 1360px 40px)');
    const radius = Number(
      /^circle\(([\d.]+)px at 1360px 40px\)$/u.exec(to ?? '')?.[1],
    );
    expect(radius).toBeCloseTo(Math.hypot(1360, 860));
    // the browser's own fade would lie over it
    expect(css).toMatch(
      /::view-transition-old\(root\),\s*::view-transition-new\(root\) \{\s*animation: none;/u,
    );
  });

  it.each([
    ['with reduced motion', { transitions: true, reducedMotion: true }],
    ['without view transitions', { transitions: false, reducedMotion: false }],
  ])('changes the mode at once %s', async (_case, browser) => {
    expect(await press(browser)).toEqual({
      mode: 'dark',
      saved: 'dark',
      animations: [],
    });
  });
});

describe('buttons and menu', () => {
  it('change without an animation', () => {
    for (const rule of css.matchAll(/([^{}]*)\{[^{}]*transition[^{}]*\}/gu)) {
      expect(rule[1]).not.toMatch(/\.btn|\.site-nav/u);
    }
  });

  it('mark menu items under the mouse, but not the current page or the title', () => {
    const hover = mediaBlocks(css, HOVER);
    expect(hover).toContain('.site-nav a:not([aria-current]):hover');
    expect(css).not.toMatch(/\.site-nav a:hover/u);
    expect(css).not.toMatch(/\.site-title a:hover/u);
  });
});

describe('the tags of a post', () => {
  it('stand beside the date, linked only if they have a page', async () => {
    const $ = await page(site, 'blog/hello-world/index.html');
    const data = $('.post-header .post-header__data');
    expect(data.find('time').text()).toBe('20 June 2024');
    expect(data.find('a.tag').attr('href')).toBe('/tags/test/');
    expect(data.find('a.tag').text()).toBe('test');
    expect(data.find('span.tag').text()).toBe('only in posts');
    expect($('.tag')).toHaveLength(2);
  });
});

describe('the blog list', () => {
  it('gives posts side by side the same rows, with two and three columns', async () => {
    const build = await buildFixtureWithTheme('boutique', {
      prepare: async (workDir) => {
        const posts = resolve(workDir, 'site', 'content', 'posts');
        for (const day of ['01', '02', '03', '04', '05', '06']) {
          await writeFile(
            resolve(posts, `older-${day}.md`),
            `---\ntitle: Older ${day}\ndate: 2001-01-${day}\n---\n\nText.\n`,
          );
        }
      },
    });
    builds.push(build);
    const $ = await page(build, 'blog/index.html');
    const items = $('.post-list__item').toArray();
    expect($(items[0]).attr('style')).toBeUndefined();
    const places = items
      .slice(1, 6)
      .map((el) =>
        [...($(el).attr('style') ?? '').matchAll(/: (\d+)/gu)].map((m) =>
          Number(m[1]),
        ),
      );
    // Row and column with two posts side by side, then with three
    expect(places).toEqual([
      [2, 1, 2, 1],
      [2, 4, 2, 3],
      [4, 1, 2, 5],
      [4, 4, 4, 1],
      [6, 1, 4, 3],
    ]);
  }, 60_000);

  it('puts all photos in equal tiles, except the newest', async () => {
    const photoPost = (title: string, day: string): string =>
      `---\ntitle: ${title}\ndate: ${day}\n---\n\n{{< photo "test-photo" >}}\n`;
    const build = await buildFixtureWithTheme('boutique', {
      prepare: async (workDir) => {
        const posts = resolve(workDir, 'site', 'content', 'posts');
        await writeFile(
          resolve(posts, 'new.md'),
          photoPost('New', '2030-01-02'),
        );
        await writeFile(
          resolve(posts, 'old.md'),
          photoPost('Old', '2030-01-01'),
        );
      },
    });
    builds.push(build);
    const $ = await page(build, 'blog/index.html');
    const items = $('.post-list__item');
    expect(items.eq(0).find('.post-list__photo').length).toBe(1);
    expect(items.eq(0).find('.post-list__tile').length).toBe(0);
    expect(items.eq(1).find('.post-list__tile > img').length).toBe(1);
    expect(css).toMatch(/\.post-list__tile \{[^}]*aspect-ratio: 3 \/ 2/u);
  }, 60_000);

  it('does without subgrid, which makes the list too short in Firefox', () => {
    expect(css).not.toMatch(/:\s*subgrid/u);
  });
});

describe('quotes and underlined text', () => {
  const rule = (selector: string): string =>
    css.split(`\n${selector} {`)[1]?.split('}')[0] ?? '';

  it('prints the source on a label instead of after a dash', () => {
    expect(rule('.prose .quote-dash')).toContain('display: none');
    expect(rule('.prose .quote-source')).toContain('display: block');
  });

  it('marks quotes line by line, <u> only with a line', () => {
    expect(rule('.prose .quote-text')).toContain('box-decoration-break: clone');
    expect(rule(':is(.prose, .page-lead) u')).not.toContain('background');
  });

  it('add no space at the end of a text', () => {
    expect(rule(':is(.prose, .page-lead) > :last-child')).toContain(
      'margin-bottom: 0',
    );
  });

  it('shows <u> in a quote, where yellow would vanish', () => {
    expect(rule('.prose .quote-text u')).toContain('currentColor');
  });
});

describe('the footer', () => {
  it('has the copyright line directly below the title', async () => {
    const $ = await page(site, 'index.html');
    const year = String(new Date().getFullYear());
    expect($('.site-footer__title + p').text()).toBe(`© ${year} Test Site`);
  });

  it('moves the copyright line up only below a title without descenders', async () => {
    const isFlat = async (build: FixtureBuild): Promise<boolean> => {
      const $ = await page(build, 'index.html');
      return $('.site-footer__title').hasClass('site-footer__title--flat');
    };
    expect(await isFlat(site)).toBe(true);
    const low = await buildFixtureWithTheme('boutique', {
      siteYaml: { title: 'Photography' },
    });
    builds.push(low);
    expect(await isFlat(low)).toBe(false);
  }, 60_000);

  it('keeps its order with and without social links', async () => {
    const parts = async (build: FixtureBuild): Promise<string[]> => {
      const $ = await page(build, 'index.html');
      return $('.site-footer__inner')
        .children()
        .toArray()
        .map((el) => ($(el).attr('class') ?? '').split(' ').pop() ?? '');
    };
    expect(await parts(site)).toEqual([
      'site-footer__name',
      'site-footer__nav',
      'site-footer__built',
    ]);
    const social = await buildFixtureWithTheme('boutique', {
      siteYaml: {
        social_links: [{ platform: 'github', url: 'https://github.com/x' }],
      },
    });
    builds.push(social);
    expect(await parts(social)).toEqual([
      'site-footer__name',
      'site-footer__nav',
      'social-links',
      'site-footer__built',
    ]);
  }, 60_000);
});

describe('the colours', () => {
  const token = (head: string, name: string): string => {
    const start = css.indexOf(head);
    expect(start, head).toBeGreaterThanOrEqual(0);
    const block = css.slice(start, css.indexOf('}', start));
    const hex = new RegExp(`--${name}: #([0-9a-f]+);`, 'u').exec(block)?.[1];
    if (hex === undefined) throw new Error(`--${name} not found in ${head}`);
    return `#${hex.length === 3 ? hex.replace(/./gu, '$&$&') : hex}`;
  };

  it.each([
    ['light', ':root {'],
    ['dark, from the system', ":root:not([data-theme='light']) {"],
    ['dark, from the button', ":root[data-theme='dark'] {"],
  ])('are easy to read on every band (%s)', (_, head) => {
    for (const text of ['color-text', 'color-text-secondary']) {
      for (const band of ['color-bg', 'color-bg-subtle']) {
        expect(
          contrast(token(head, text), token(head, band)),
          `${text} on ${band}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  // Black on black around the yellow buttons, once: the ring had the colour of
  // the text (found in the keyboard check)
  it('give the focus ring a colour that shows on each background', () => {
    expect(css).toContain('outline: 3px solid var(--bq-focus)');
    expect(css).not.toMatch(/outline[^;]*currentColor/u);
    expect(css).toMatch(
      /\.band--black,\n\.site-footer,\n\.nav-open \.site-header \{\n\s*--bq-focus: #fff/u,
    );
  });

  it('keep black text readable on the yellow', () => {
    expect(
      contrast('#000000', token(':root {', 'bq-signal')),
    ).toBeGreaterThanOrEqual(7);
  });
});
