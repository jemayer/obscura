import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from '../src/build.js';
import { renderMessage } from '../src/messages.js';
import {
  buildFixtureWithTheme,
  removeWorkDir,
  type FixtureBuild,
} from './helpers/themes.js';

// listed: false keeps a gallery's photos out of every overview: tag pages,
// location pages and the sitemap. Their photo pages are still built
// (obscura-1ccc).

const UNLISTED_SIDECAR = 'site/content/photos/post-assets/post-asset-01.yaml';
const LISTED_SIDECAR = 'site/content/photos/test-gallery/test-photo.yaml';
const GALLERIES = 'site/config/galleries.yaml';

/** The fixture's post-assets gallery is unlisted; give its photo private values. */
async function privateValues(workDir: string): Promise<void> {
  const unlisted = resolve(workDir, UNLISTED_SIDECAR);
  const yaml = (await readFile(unlisted, 'utf8')).replace(
    /^tags:\n(?: {2}- .*\n)*/mu,
    'tags:\n  - test\n  - private-client\n  - black-white\n',
  );
  await writeFile(unlisted, `${yaml}location: Secret Place\n`);
  const listed = resolve(workDir, LISTED_SIDECAR);
  await writeFile(
    listed,
    (await readFile(listed, 'utf8')).replace(
      /^tags:\n(?: {2}- .*\n)*/mu,
      'tags:\n  - test\n  - black & white\n',
    ),
  );
}

async function setPostAssetsListed(
  workDir: string,
  listed: boolean,
): Promise<void> {
  const path = resolve(workDir, GALLERIES);
  const yaml = await readFile(path, 'utf8');
  await writeFile(
    path,
    yaml.replace(
      /(slug: post-assets[\s\S]*?listed: )(true|false)/u,
      `$1${String(listed)}`,
    ),
  );
}

const read = (site: FixtureBuild, path: string): Promise<string> =>
  readFile(resolve(site.distDir, path), 'utf8');

describe('unlisted galleries', () => {
  let site: FixtureBuild;

  beforeAll(async () => {
    site = await buildFixtureWithTheme('editorial', {
      prepare: privateValues,
    });
  }, 60_000);

  afterAll(async () => {
    await removeWorkDir(site.workDir);
  });

  it('keeps unlisted photos off tag and location pages', async () => {
    expect(existsSync(resolve(site.distDir, 'tags/private-client'))).toBe(
      false,
    );
    expect(existsSync(resolve(site.distDir, 'locations/secret-place'))).toBe(
      false,
    );
    const shared = await read(site, 'tags/test/index.html');
    expect(shared).toContain('test-photo');
    expect(shared).not.toContain('post-asset-01');
    for (const index of ['tags/index.html', 'locations/index.html']) {
      const html = await read(site, index);
      expect(html, index).not.toContain('private-client');
      expect(html, index).not.toContain('secret-place');
    }
  });

  it('still builds the photo page of an unlisted photo', () => {
    expect(
      existsSync(
        resolve(
          site.distDir,
          'photography/post-assets/post-asset-01/index.html',
        ),
      ),
    ).toBe(true);
  });

  it('leaves unlisted photos out of the sitemap', async () => {
    const sitemap = await read(site, 'sitemap.xml');
    expect(sitemap).toContain('test-photo');
    expect(sitemap).not.toContain('post-asset-01');
    expect(sitemap).not.toContain('/tags/private-client/');
    expect(sitemap).not.toContain('/locations/secret-place/');
  });

  it('does not warn about spellings that only unlisted photos use', () => {
    const messages = site.result.messages.map(renderMessage).join('\n');
    expect(messages).not.toContain('have the same URL');
  });

  it('brings them back when the gallery is listed, and removes them again', async () => {
    await setPostAssetsListed(site.workDir, true);
    await build(site.workDir);
    expect(
      existsSync(resolve(site.distDir, 'tags/private-client/index.html')),
    ).toBe(true);
    expect(await read(site, 'sitemap.xml')).toContain('post-asset-01');

    await setPostAssetsListed(site.workDir, false);
    await build(site.workDir);
    expect(existsSync(resolve(site.distDir, 'tags/private-client'))).toBe(
      false,
    );
    expect(await read(site, 'sitemap.xml')).not.toContain('post-asset-01');
  }, 60_000);
});

describe('every gallery unlisted', () => {
  let site: FixtureBuild;

  beforeAll(async () => {
    site = await buildFixtureWithTheme('editorial', {
      prepare: async (workDir) => {
        const path = resolve(workDir, GALLERIES);
        await writeFile(
          path,
          (await readFile(path, 'utf8')).replaceAll(
            'listed: true',
            'listed: false',
          ),
        );
      },
    });
  }, 60_000);

  afterAll(async () => {
    await removeWorkDir(site.workDir);
  });

  it('still builds, without tag or location pages', async () => {
    expect(site.result.success).toBe(true);
    // Like a site without tags: no overview, and the sitemap names none
    expect(existsSync(resolve(site.distDir, 'tags'))).toBe(false);
    expect(existsSync(resolve(site.distDir, 'locations'))).toBe(false);
    expect(await read(site, 'sitemap.xml')).not.toContain('/tags/');
  });
});
