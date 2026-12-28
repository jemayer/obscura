import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync } from 'node:fs';
import { appendFile, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from '../src/build.js';
import { buildFixtureWithTheme } from './helpers/themes.js';

// A failed build must leave the last good site in dist/: whoever deploys it
// anyway would otherwise take the live site offline (obscura-f9m9).

let workDir: string;
const at = (path: string): string => resolve(workDir, path);

beforeEach(async () => {
  ({ workDir } = await buildFixtureWithTheme('editorial'));
});

afterEach(async () => {
  await rm(workDir, { recursive: true, force: true });
});

/** The parts of a built site a failed build could take away. */
const SITE_FILES = [
  'dist/index.html',
  'dist/blog/hello-world/index.html',
  'dist/feed.xml',
  'dist/assets/theme/css/style.css',
  'dist/assets/images/test-gallery/test-photo-thumb.webp',
  '.cache/image-cache.json',
];

const missingFiles = (): string[] =>
  SITE_FILES.filter((file) => !existsSync(at(file)));

const BROKEN_CONTENT: readonly {
  readonly problem: string;
  readonly error: string;
  readonly breakSite: () => Promise<void>;
}[] = [
  {
    problem: 'an unsupported image',
    error: 'Unsupported image format',
    breakSite: () =>
      writeFile(at('site/content/photos/test-gallery/raw.dng'), ''),
  },
  {
    problem: 'a shortcode without a photo',
    error: 'Photo not found',
    breakSite: () =>
      appendFile(
        at('site/content/posts/hello-world.md'),
        '\n{{< photo "nope" >}}\n',
      ),
  },
  {
    problem: 'an unknown theme',
    error: 'Theme "nope" not found',
    breakSite: async () => {
      const path = at('site/config/site.yaml');
      const yaml = await readFile(path, 'utf-8');
      await writeFile(path, yaml.replace(/^theme:.*$/mu, 'theme: nope'));
    },
  },
  {
    problem: 'a menu link to a page that does not exist',
    error: 'Navigation error',
    breakSite: () =>
      appendFile(
        at('site/config/site.yaml'),
        '\nnavigation:\n  - label: Nope\n    url: page:nope\n',
      ),
  },
];

describe('a failed build keeps the last good site', () => {
  it.each(BROKEN_CONTENT)('$problem', async ({ error, breakSite }) => {
    expect(missingFiles()).toEqual([]);
    await breakSite();
    await expect(build(workDir)).rejects.toThrow(error);
    expect(missingFiles()).toEqual([]);
  });

  it.each(BROKEN_CONTENT)(
    '$problem, with --clean',
    async ({ error, breakSite }) => {
      await breakSite();
      await expect(build(workDir, { clean: true })).rejects.toThrow(error);
      expect(missingFiles()).toEqual([]);
    },
  );

  it('a photo that cannot be processed', async () => {
    await writeFile(
      at('site/content/photos/test-gallery/broken.jpg'),
      'not a photo',
    );
    await expect(build(workDir)).rejects.toThrow(
      /Can't read photo .*test-gallery\/broken\.jpg/,
    );
    expect(missingFiles()).toEqual([]);
  });
});

describe('a successful build still clears what is gone', () => {
  it.each([{ clean: false }, { clean: true }])(
    'removes old pages and theme files (clean: $clean)',
    async (options) => {
      await rm(at('site/content/pages/about.md'));
      await writeFile(at('dist/assets/theme/old.css'), '');
      await build(workDir, options);
      expect(existsSync(at('dist/about/index.html'))).toBe(false);
      expect(existsSync(at('dist/assets/theme/old.css'))).toBe(false);
      expect(missingFiles()).toEqual([]);
    },
  );
});
