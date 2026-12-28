import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from '../src/build.js';
import {
  buildFixtureWithTheme,
  removeWorkDir,
  type FixtureBuild,
} from './helpers/themes.js';
import {
  galleryListedValueWarning,
  listedValueWarning,
} from '../src/hidden-photos.js';
import { renderMessage } from '../src/messages.js';

// listed: false in a photo's sidecar: the page is built, reachable by its
// link, but the photo is in no list (obscura-cgf1).

describe('listed values', () => {
  it('words the warning for a listed value it cannot read', () => {
    expect(
      renderMessage(
        listedValueWarning('site/content/photos/berlin/dsc01.yaml', 'no'),
      ),
    ).toBe(
      '⚠ site/content/photos/berlin/dsc01.yaml: unknown value "no" for listed, so the photo counts as listed (true).\n' +
        '  Write listed: true or listed: false, without quotes.',
    );
  });
});

const HIDDEN_SIDECAR = 'site/content/photos/test-gallery/hidden-photo.yaml';
const LISTED_SIDECAR = 'site/content/photos/test-gallery/test-photo.yaml';
const UNLISTED_GALLERY_SIDECAR =
  'site/content/photos/post-assets/post-asset-01.yaml';

/** A second photo in test-gallery, hidden, with values only it has. */
async function addHiddenPhoto(
  workDir: string,
  listed = 'false',
): Promise<void> {
  const gallery = resolve(workDir, 'site/content/photos/test-gallery');
  await copyFile(
    resolve(gallery, 'test-photo.jpg'),
    resolve(gallery, 'hidden-photo.jpg'),
  );
  await writeFile(
    resolve(workDir, HIDDEN_SIDECAR),
    [
      'title: Hidden Photo',
      'date: 2024-06-16',
      'location: Secret Place',
      'tags:',
      '  - test',
      '  - private-client',
      '  - black-white',
      `listed: ${listed}`,
      '',
    ].join('\n'),
  );
  // A listed spelling that shares a URL with the hidden photo's tag
  const listedPath = resolve(workDir, LISTED_SIDECAR);
  await writeFile(
    listedPath,
    `${await readFile(listedPath, 'utf8')}  - black & white\n`,
  );
}

async function appendTo(
  workDir: string,
  path: string,
  text: string,
): Promise<void> {
  const full = resolve(workDir, path);
  await writeFile(full, `${await readFile(full, 'utf8')}${text}`);
}

const read = (site: FixtureBuild, path: string): Promise<string> =>
  readFile(resolve(site.distDir, path), 'utf8');
const exists = (site: FixtureBuild, path: string): boolean =>
  existsSync(resolve(site.distDir, path));

describe('a hidden photo', () => {
  let site: FixtureBuild;

  beforeAll(async () => {
    site = await buildFixtureWithTheme('editorial', {
      prepare: (dir) => addHiddenPhoto(dir),
    });
  }, 60_000);

  afterAll(async () => {
    await removeWorkDir(site.workDir);
  });

  it('is left out of its gallery page', async () => {
    const html = await read(site, 'photography/test-gallery/index.html');
    expect(html).toContain('test-photo/');
    expect(html).not.toContain('hidden-photo');
  });

  it('still gets its page, with its image', async () => {
    const html = await read(
      site,
      'photography/test-gallery/hidden-photo/index.html',
    );
    expect(html).toMatch(/<img[^>]+src="[^"]*hidden-photo/u);
  });

  it('is kept off tag and location pages', async () => {
    expect(exists(site, 'tags/private-client/index.html')).toBe(false);
    expect(exists(site, 'locations/secret-place/index.html')).toBe(false);
    const tag = await read(site, 'tags/test/index.html');
    expect(tag).toContain('test-photo/');
    expect(tag).not.toContain('hidden-photo');
  });

  it('is left out of the sitemap and the recent shots', async () => {
    expect(await read(site, 'sitemap.xml')).not.toContain('hidden-photo');
    expect(await read(site, 'index.html')).not.toContain('hidden-photo');
  });

  it('does not warn about spellings that only hidden photos use', () => {
    const messages = site.result.messages.map(renderMessage).join('\n');
    expect(messages).not.toContain('have the same URL');
  });
});

describe('an unlisted gallery', () => {
  let site: FixtureBuild;

  beforeAll(async () => {
    site = await buildFixtureWithTheme('editorial');
  }, 60_000);

  afterAll(async () => {
    await removeWorkDir(site.workDir);
  });

  it('has its photos on tag pages and in the sitemap', async () => {
    expect(await read(site, 'tags/test/index.html')).toContain(
      'post-asset-01/',
    );
    expect(await read(site, 'sitemap.xml')).toContain(
      'photography/post-assets/post-asset-01/</loc>',
    );
  });

  it('gets its page, in no list', async () => {
    expect(await read(site, 'photography/post-assets/index.html')).toContain(
      'post-asset-01/',
    );
    expect(await read(site, 'photography/index.html')).not.toContain(
      'post-assets/',
    );
    expect(await read(site, 'sitemap.xml')).not.toContain(
      'photography/post-assets/</loc>',
    );
    expect(await read(site, 'index.html')).not.toContain('post-asset-01');
  });
});

describe('hidden photos in special places', () => {
  const sites: FixtureBuild[] = [];
  afterAll(async () => {
    for (const site of sites) await removeWorkDir(site.workDir);
  });

  it('keeps a hidden photo as hero_image', async () => {
    const site = await buildFixtureWithTheme('editorial', {
      siteYaml: { hero_image: 'test-gallery/hidden-photo' },
      prepare: (dir) => addHiddenPhoto(dir),
    });
    sites.push(site);
    expect(await read(site, 'index.html')).toContain('hidden-photo');
  }, 60_000);

  it('builds a gallery whose photos are all hidden', async () => {
    const site = await buildFixtureWithTheme('editorial', {
      prepare: async (dir) => {
        await addHiddenPhoto(dir);
        await appendTo(dir, LISTED_SIDECAR, 'listed: false\n');
      },
    });
    sites.push(site);
    expect(site.result.success).toBe(true);
    expect(await read(site, 'photography/index.html')).toContain('0 photos');
    expect(
      await read(site, 'photography/test-gallery/index.html'),
    ).not.toContain('test-photo/');
  }, 60_000);

  it('hides a photo inside an unlisted gallery', async () => {
    const site = await buildFixtureWithTheme('editorial', {
      prepare: (dir) =>
        appendTo(dir, UNLISTED_GALLERY_SIDECAR, 'listed: false\n'),
    });
    sites.push(site);
    expect(
      exists(site, 'photography/post-assets/post-asset-01/index.html'),
    ).toBe(true);
    expect(await read(site, 'tags/test/index.html')).not.toContain(
      'post-asset-01',
    );
    expect(await read(site, 'sitemap.xml')).not.toContain('post-asset-01');
    expect(
      await read(site, 'photography/post-assets/index.html'),
    ).not.toContain('post-asset-01/');
  }, 60_000);

  it('brings a photo back when listed, and hides it again', async () => {
    const site = await buildFixtureWithTheme('editorial', {
      prepare: (dir) => addHiddenPhoto(dir),
    });
    sites.push(site);
    const sidecar = resolve(site.workDir, HIDDEN_SIDECAR);
    const hidden = await readFile(sidecar, 'utf8');
    const tagPage = 'tags/private-client/index.html';
    expect(exists(site, tagPage)).toBe(false);

    await writeFile(sidecar, hidden.replace('listed: false\n', ''));
    await build(site.workDir);
    expect(exists(site, tagPage)).toBe(true);

    await writeFile(sidecar, hidden);
    await build(site.workDir);
    expect(exists(site, tagPage)).toBe(false);
  }, 60_000);

  it('warns about a listed value it cannot read, and keeps the photo listed', async () => {
    const site = await buildFixtureWithTheme('editorial', {
      prepare: async (dir) => {
        await addHiddenPhoto(dir, '"false"');
        const galleries = resolve(dir, 'site/config/galleries.yaml');
        await writeFile(
          galleries,
          (await readFile(galleries, 'utf8')).replace(
            /(slug: post-assets[\s\S]*?listed: )false/u,
            '$1"false"',
          ),
        );
      },
    });
    sites.push(site);
    const messages: string[] = [];
    await build(site.workDir, {
      onEvent: (event) => {
        if (event.type === 'message')
          messages.push(renderMessage(event.message));
      },
    });
    expect(messages).toContain(
      renderMessage(listedValueWarning(HIDDEN_SIDECAR, 'false')),
    );
    expect(messages).toContain(
      renderMessage(galleryListedValueWarning('post-assets', 'false')),
    );
    expect(await read(site, 'photography/test-gallery/index.html')).toContain(
      'hidden-photo/',
    );
  }, 60_000);
});
