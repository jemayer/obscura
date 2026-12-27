import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { basename, join, resolve } from 'node:path';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import type { BuildEvent } from '../src/build-events.js';
import { processAllPhotosWithCache } from '../src/image-cache.js';
import { pruneOrphanedImages } from '../src/image-prune.js';
import type { ImageConfig } from '../src/types.js';

// obscura-z4xj: when only the naming rules change (as in ADR-019), cached
// images are renamed instead of re-encoded.

const CONFIG: ImageConfig = {
  breakpoints: [400],
  webp_quality: 80,
  max_dimension: 2400,
};

interface Manifest {
  entries: Record<
    string,
    {
      hash: string;
      variants: { width: number; height: number; path: string }[];
      thumbnailPath: string;
    }
  >;
}

let root: string;
let distDir: string;
const galleryDir = (): string => resolve(distDir, 'assets', 'images', 'g');
const manifestPath = (): string => resolve(root, '.cache', 'image-cache.json');
const photo = (
  file: string,
): {
  slug: string;
  gallerySlug: string;
  sourcePath: string;
} => ({
  slug: `g/${basename(file, '.jpg').toLowerCase().replace(/_/gu, '-')}`,
  gallerySlug: 'g',
  sourcePath: resolve(root, 'src', file),
});
const photos = (): ReturnType<typeof photo>[] =>
  ['L1005559.jpg', 'IMG_8532.jpg', 'plain.jpg'].map(photo);

async function readManifest(): Promise<Manifest> {
  return JSON.parse(await readFile(manifestPath(), 'utf-8')) as Manifest;
}

/** Case-safe rename via a temporary name. */
async function renameExact(from: string, to: string): Promise<void> {
  await rename(from, `${from}.tmp`);
  await rename(`${from}.tmp`, to);
}

/**
 * Put the files and manifest entries of the given photos back into the state
 * a build before ADR-019 left: images named after the source file.
 */
async function useOldNames(files: readonly string[]): Promise<void> {
  const manifest = await readManifest();
  for (const file of files) {
    const { slug } = photo(file);
    const entry = manifest.entries[slug];
    if (!entry) throw new Error(`no cache entry for ${slug}`);
    const oldBase = basename(file, '.jpg');
    const toOld = (path: string): string =>
      path.replace(/\/[^/]+-(\d+w|thumb)\.webp$/u, `/${oldBase}-$1.webp`);
    for (const path of [
      ...entry.variants.map((v) => v.path),
      entry.thumbnailPath,
    ]) {
      await renameExact(
        resolve(distDir, path.slice(1)),
        resolve(distDir, toOld(path).slice(1)),
      );
    }
    entry.variants = entry.variants.map((v) => ({ ...v, path: toOld(v.path) }));
    entry.thumbnailPath = toOld(entry.thumbnailPath);
  }
  await writeFile(manifestPath(), JSON.stringify(manifest));
}

async function inode(name: string): Promise<number> {
  return (await stat(resolve(galleryDir(), name))).ino;
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'obscura-cache-rename-'));
  distDir = resolve(root, 'dist');
  await mkdir(resolve(root, 'src'), { recursive: true });
  for (const file of ['L1005559.jpg', 'IMG_8532.jpg', 'plain.jpg']) {
    await sharp({
      create: { width: 600, height: 400, channels: 3, background: '#556677' },
    })
      .jpeg()
      .toFile(resolve(root, 'src', file));
  }
  await processAllPhotosWithCache(photos(), root, distDir, CONFIG);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(root, { recursive: true, force: true });
});

describe('cache entries with outdated file names', () => {
  it('renames the files instead of re-encoding them', async () => {
    await useOldNames(['L1005559.jpg', 'IMG_8532.jpg']);
    const before = {
      leica: await inode('L1005559-400w.webp'),
      iphone: await inode('IMG_8532-thumb.webp'),
      plain: await inode('plain-400w.webp'),
    };
    const events: BuildEvent[] = [];

    const results = await processAllPhotosWithCache(
      photos(),
      root,
      distDir,
      CONFIG,
      (e) => events.push(e),
    );

    // Exact new names, nothing left under the old ones
    expect((await readdir(galleryDir())).sort()).toEqual([
      'img-8532-400w.webp',
      'img-8532-600w.webp',
      'img-8532-thumb.webp',
      'l1005559-400w.webp',
      'l1005559-600w.webp',
      'l1005559-thumb.webp',
      'plain-400w.webp',
      'plain-600w.webp',
      'plain-thumb.webp',
    ]);
    // Same inode: the files were moved, not encoded again
    expect(await inode('l1005559-400w.webp')).toBe(before.leica);
    expect(await inode('img-8532-thumb.webp')).toBe(before.iphone);
    expect(await inode('plain-400w.webp')).toBe(before.plain);

    expect(results.get('g/l1005559')?.thumbnailPath).toBe(
      '/assets/images/g/l1005559-thumb.webp',
    );
    const manifest = await readManifest();
    expect(manifest.entries['g/l1005559']?.variants.map((v) => v.path)).toEqual(
      [
        '/assets/images/g/l1005559-400w.webp',
        '/assets/images/g/l1005559-600w.webp',
      ],
    );
    expect(events).toContainEqual({
      type: 'message',
      message: {
        kind: 'status',
        text: 'Image cache: 3/3 photos skipped (unchanged)',
      },
    });
    expect(events).toContainEqual({
      type: 'message',
      message: {
        kind: 'status',
        text: 'Image cache: renamed the images of 2 photos to the current naming scheme (no re-encoding)',
      },
    });
  });

  it('re-encodes when a file under the old name is missing', async () => {
    await useOldNames(['L1005559.jpg']);
    await rm(resolve(galleryDir(), 'L1005559-600w.webp'));
    const before = await inode('L1005559-400w.webp');

    const results = await processAllPhotosWithCache(
      photos(),
      root,
      distDir,
      CONFIG,
    );
    // Like build(): prune what this run didn't produce. On case-sensitive file
    // systems (Linux) the old L1005559-* files are separate files and only go
    // here; on macOS/Windows re-encoding already replaced them.
    await pruneOrphanedImages(
      distDir,
      [...results.values()].flatMap((r) => [
        ...r.variants.map((v) => v.path),
        r.thumbnailPath,
      ]),
    );

    const leica = (await readdir(galleryDir()))
      .filter((f) => /^l1005559-/iu.test(f))
      .sort();
    expect(leica).toEqual([
      'l1005559-400w.webp',
      'l1005559-600w.webp',
      'l1005559-thumb.webp',
    ]);
    expect(await inode('l1005559-400w.webp')).not.toBe(before);
  });

  it('says nothing about renaming when no names changed', async () => {
    const events: BuildEvent[] = [];
    await processAllPhotosWithCache(photos(), root, distDir, CONFIG, (e) =>
      events.push(e),
    );
    expect(
      events.some(
        (e) => e.type === 'message' && e.message.text.includes('renamed'),
      ),
    ).toBe(false);
  });
});
