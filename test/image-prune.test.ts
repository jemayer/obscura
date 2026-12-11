import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  vi,
} from 'vitest';
import { resolve, join } from 'node:path';
import {
  cp,
  link,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { formatPrunedImages, pruneOrphanedImages } from '../src/image-prune.js';
import { build } from '../src/build.js';

describe('pruneOrphanedImages', () => {
  let distDir: string;
  const images = (...p: string[]): string =>
    resolve(distDir, 'assets', 'images', ...p);

  beforeEach(async () => {
    distDir = resolve(await mkdtemp(join(tmpdir(), 'obscura-prune-')), 'dist');
    await mkdir(images('keep'), { recursive: true });
    await mkdir(images('gone'), { recursive: true });
    for (const f of [
      images('keep', 'a-400w.webp'),
      images('keep', 'a-thumb.webp'),
      images('keep', 'old-400w.webp'),
      images('gone', 'b-400w.webp'),
      images('logo-light.svg'),
    ]) {
      await writeFile(f, '');
    }
  });

  afterEach(async () => {
    await rm(resolve(distDir, '..'), { recursive: true, force: true });
  });

  it('removes files this build did not produce, and folders left empty', async () => {
    const removed = await pruneOrphanedImages(distDir, [
      '/assets/images/keep/a-400w.webp',
      '/assets/images/keep/a-thumb.webp',
      '/assets/images/logo-light.svg',
    ]);

    expect(removed).toEqual([
      'assets/images/gone/b-400w.webp',
      'assets/images/keep/old-400w.webp',
    ]);
    expect(await readdir(images('keep'))).toEqual([
      'a-400w.webp',
      'a-thumb.webp',
    ]);
    expect(existsSync(images('gone'))).toBe(false);
    expect(existsSync(images('logo-light.svg'))).toBe(true);
  });

  it('keeps the images folder itself, even when everything is removed', async () => {
    await pruneOrphanedImages(distDir, []);
    expect(await readdir(images())).toEqual([]);
  });

  it('removes a symlink without touching its target', async () => {
    const outside = resolve(distDir, '..', 'outside.webp');
    await writeFile(outside, 'keep me');
    await symlink(outside, images('keep', 'link-400w.webp'));

    const removed = await pruneOrphanedImages(distDir, []);

    expect(removed).toContain('assets/images/keep/link-400w.webp');
    expect(await readFile(outside, 'utf-8')).toBe('keep me');
  });

  it('never deletes a produced file listed under another name', async () => {
    // Same inode, two names: like `L…` and `l…` on a case-insensitive file
    // system, which is where this protects a just-written image.
    await link(images('keep', 'a-400w.webp'), images('keep', 'alias.webp'));
    const removed = await pruneOrphanedImages(distDir, [
      '/assets/images/keep/a-400w.webp',
    ]);
    expect(removed).not.toContain('assets/images/keep/alias.webp');
    expect(existsSync(images('keep', 'a-400w.webp'))).toBe(true);
  });

  it('does nothing when dist/assets/images/ does not exist', async () => {
    await rm(distDir, { recursive: true, force: true });
    expect(await pruneOrphanedImages(distDir, [])).toEqual([]);
  });
});

describe('formatPrunedImages', () => {
  it('is silent when nothing was removed', () => {
    expect(formatPrunedImages([])).toEqual([]);
  });

  it('groups files by photo, widths ascending and thumbnail last', () => {
    expect(
      formatPrunedImages([
        'assets/images/sample/sample-06-1200w.webp',
        'assets/images/sample/sample-06-400w.webp',
        'assets/images/sample/sample-06-thumb.webp',
        'assets/images/sample/sample-06-800w.webp',
        'assets/images/street/x-thumb.webp',
        'assets/images/logo-dark.svg',
      ]),
    ).toEqual([
      'Removed 6 image files no longer used by any photo:',
      '  - assets/images/logo-dark.svg',
      '  - assets/images/sample/sample-06-{400w,800w,1200w,thumb}.webp',
      '  - assets/images/street/x-thumb.webp',
    ]);
  });

  it('uses the singular for one file', () => {
    expect(formatPrunedImages(['assets/images/a/b-thumb.webp'])[0]).toBe(
      'Removed 1 image file no longer used by any photo:',
    );
  });
});

// End-to-end: incremental builds after deleting, renaming and moving photos.
describe('incremental build removes orphaned images', () => {
  const FIXTURE_DIR = resolve(import.meta.dirname, 'fixtures', 'site');
  const THEME_SRC = resolve(import.meta.dirname, '..', 'themes', 'editorial');
  let siteDir: string;
  const photos = (...p: string[]): string =>
    resolve(siteDir, 'site', 'content', 'photos', ...p);
  const images = (...p: string[]): string =>
    resolve(siteDir, 'dist', 'assets', 'images', ...p);
  const manifest = async (): Promise<string[]> =>
    Object.keys(
      (
        JSON.parse(
          await readFile(
            resolve(siteDir, '.cache', 'image-cache.json'),
            'utf-8',
          ),
        ) as { entries: Record<string, unknown> }
      ).entries,
    ).sort();

  beforeAll(async () => {
    siteDir = await mkdtemp(join(tmpdir(), 'obscura-prune-build-'));
    await cp(FIXTURE_DIR, siteDir, { recursive: true });
    await mkdir(resolve(siteDir, 'themes'), { recursive: true });
    await symlink(THEME_SRC, resolve(siteDir, 'themes', 'editorial'));
    for (const name of ['extra.jpg', 'Rename Me.jpg', 'move-me.jpg']) {
      await cp(
        photos('test-gallery', 'test-photo.jpg'),
        photos('test-gallery', name),
      );
    }
    await mkdir(resolve(siteDir, 'site', 'content', 'images'), {
      recursive: true,
    });
    await writeFile(
      resolve(siteDir, 'site', 'content', 'images', 'logo-light.svg'),
      '<svg/>',
    );
    // A leftover from before ADR-019, named after the source file.
    await mkdir(images('test-gallery'), { recursive: true });
    await writeFile(images('test-gallery', 'IMG_1234-400w.webp'), '');

    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await build(siteDir);
  }, 60_000);

  afterAll(async () => {
    vi.restoreAllMocks();
    await rm(siteDir, { recursive: true, force: true });
  });

  it('removes leftovers from older builds on the first build', () => {
    expect(existsSync(images('test-gallery', 'IMG_1234-400w.webp'))).toBe(
      false,
    );
    expect(existsSync(images('test-gallery', 'extra-100w.webp'))).toBe(true);
    expect(existsSync(images('logo-light.svg'))).toBe(true);
  });

  it('removes the images of a deleted photo and drops it from the cache', async () => {
    const kept = images('test-gallery', 'test-photo-100w.webp');
    const keptMtime = (await stat(kept)).mtimeMs;
    await rm(photos('test-gallery', 'extra.jpg'));
    await rm(photos('test-gallery', 'extra.yaml'));
    const log = vi.mocked(console.log);
    log.mockClear();

    const result = await build(siteDir);

    expect(result.prunedImages).toEqual([
      'assets/images/test-gallery/extra-100w.webp',
      'assets/images/test-gallery/extra-thumb.webp',
    ]);
    expect(log).toHaveBeenCalledWith(
      'Removed 2 image files no longer used by any photo:',
    );
    expect(log).toHaveBeenCalledWith(
      '  - assets/images/test-gallery/extra-{100w,thumb}.webp',
    );
    expect(await manifest()).not.toContain('test-gallery/extra');
    // Unchanged photos stay cache hits: their files are not rewritten.
    expect((await stat(kept)).mtimeMs).toBe(keptMtime);
  }, 60_000);

  it('removes the old images of a renamed photo', async () => {
    await rename(
      photos('test-gallery', 'Rename Me.jpg'),
      photos('test-gallery', 'renamed.jpg'),
    );
    await rename(
      photos('test-gallery', 'Rename Me.yaml'),
      photos('test-gallery', 'renamed.yaml'),
    );

    const result = await build(siteDir);

    expect(result.prunedImages).toEqual([
      'assets/images/test-gallery/rename-me-100w.webp',
      'assets/images/test-gallery/rename-me-thumb.webp',
    ]);
    expect(existsSync(images('test-gallery', 'renamed-100w.webp'))).toBe(true);
    expect(await manifest()).not.toContain('test-gallery/rename-me');
  }, 60_000);

  it('removes the old images of a photo moved to another gallery', async () => {
    await rename(
      photos('test-gallery', 'move-me.jpg'),
      photos('post-assets', 'move-me.jpg'),
    );
    await rename(
      photos('test-gallery', 'move-me.yaml'),
      photos('post-assets', 'move-me.yaml'),
    );

    const result = await build(siteDir);

    expect(result.prunedImages).toEqual([
      'assets/images/test-gallery/move-me-100w.webp',
      'assets/images/test-gallery/move-me-thumb.webp',
    ]);
    expect(existsSync(images('post-assets', 'move-me-100w.webp'))).toBe(true);
  }, 60_000);

  it('removes a whole gallery folder when the gallery leaves the config', async () => {
    const config = resolve(siteDir, 'site', 'config', 'galleries.yaml');
    const yaml = await readFile(config, 'utf-8');
    await writeFile(
      config,
      yaml.replace(/ {2}- slug: post-assets[\s\S]*$/u, ''),
    );

    await build(siteDir);

    expect(existsSync(images('post-assets'))).toBe(false);
    expect(existsSync(images('test-gallery'))).toBe(true);
  }, 60_000);

  it('removes a logo once its source is gone, and is silent when nothing changes', async () => {
    await rm(resolve(siteDir, 'site', 'content', 'images', 'logo-light.svg'));
    expect((await build(siteDir)).prunedImages).toEqual([
      'assets/images/logo-light.svg',
    ]);

    const log = vi.mocked(console.log);
    log.mockClear();
    expect((await build(siteDir)).prunedImages).toEqual([]);
    expect(
      log.mock.calls.some(([line]) => String(line).startsWith('Removed')),
    ).toBe(false);
  }, 60_000);
});

// Real-site regression (obscura-6ui5): on case-insensitive file systems
// (macOS, Windows), writing `l1005559-100w.webp` over a pre-ADR-019
// `L1005559-100w.webp` keeps the old spelling. Prune then deleted the image
// the build had just written, and the wrong-case name would 404 on a
// case-sensitive web server.
/** Whether the temp dir's file system treats `L` and `l` as the same file. */
function isCaseInsensitive(): boolean {
  const dir = mkdtempSync(join(tmpdir(), 'obscura-probe-'));
  try {
    writeFileSync(join(dir, 'CaseProbe'), '');
    return existsSync(join(dir, 'caseprobe'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const CASE_INSENSITIVE = isCaseInsensitive();

describe('image names on case-insensitive file systems', () => {
  const FIXTURE_DIR = resolve(import.meta.dirname, 'fixtures', 'site');
  const THEME_SRC = resolve(import.meta.dirname, '..', 'themes', 'editorial');
  let siteDir: string;
  const gallery = (): string =>
    resolve(siteDir, 'dist', 'assets', 'images', 'test-gallery');
  const leica = async (): Promise<string[]> =>
    (await readdir(gallery())).filter((f) => /^l1005559-/iu.test(f)).sort();

  beforeAll(async () => {
    siteDir = await mkdtemp(join(tmpdir(), 'obscura-case-'));
    await cp(FIXTURE_DIR, siteDir, { recursive: true });
    await mkdir(resolve(siteDir, 'themes'), { recursive: true });
    await symlink(THEME_SRC, resolve(siteDir, 'themes', 'editorial'));
    const photos = resolve(
      siteDir,
      'site',
      'content',
      'photos',
      'test-gallery',
    );
    await cp(
      resolve(photos, 'test-photo.jpg'),
      resolve(photos, 'L1005559.jpg'),
    );
    // Images an Obscura build before ADR-019 left behind for L1005559.jpg
    await mkdir(gallery(), { recursive: true });
    await writeFile(resolve(gallery(), 'L1005559-100w.webp'), 'old');
    await writeFile(resolve(gallery(), 'L1005559-thumb.webp'), 'old');

    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await build(siteDir);
  }, 60_000);

  afterAll(async () => {
    vi.restoreAllMocks();
    await rm(siteDir, { recursive: true, force: true });
  });

  it('writes images under their exact new names and keeps them', async () => {
    expect(await leica()).toEqual([
      'l1005559-100w.webp',
      'l1005559-thumb.webp',
    ]);
    expect(
      await readFile(resolve(gallery(), 'l1005559-thumb.webp'), 'utf-8'),
    ).not.toBe('old');
  });

  // Only meaningful where L and l are one file (macOS, Windows); skipped on
  // case-sensitive file systems such as Linux CI.
  it.runIf(CASE_INSENSITIVE)(
    'rewrites wrong-case files instead of trusting them as cached',
    async () => {
      // Simulate a file that kept its old spelling (two renames, because a
      // case-only rename is a no-op on some case-insensitive file systems).
      for (const suffix of ['100w', 'thumb']) {
        const right = resolve(gallery(), `l1005559-${suffix}.webp`);
        const tmp = resolve(gallery(), `tmp-${suffix}`);
        await rename(right, tmp);
        await rename(tmp, resolve(gallery(), `L1005559-${suffix}.webp`));
      }
      expect(await leica()).toEqual([
        'L1005559-100w.webp',
        'L1005559-thumb.webp',
      ]);

      const result = await build(siteDir);

      expect(await leica()).toEqual([
        'l1005559-100w.webp',
        'l1005559-thumb.webp',
      ]);
      expect(result.prunedImages).toEqual([]);
    },
    60_000,
  );
});
