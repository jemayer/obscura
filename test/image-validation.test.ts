import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { resolve, join } from 'node:path';
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import {
  UnsupportedImageFormatError,
  validateAllGalleryFormats,
  validateGalleryFormats,
} from '../src/image-validation.js';
import { build } from '../src/build.js';

const FIXTURE_DIR = resolve(import.meta.dirname, 'fixtures', 'site');
const THEME_SRC = resolve(import.meta.dirname, '..', 'themes', 'editorial');

describe('validateGalleryFormats', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'obscura-formats-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  async function touch(...names: string[]): Promise<void> {
    for (const name of names) await writeFile(resolve(dir, name), '');
  }

  it('accepts every supported format, in any letter case', async () => {
    await touch(
      'a.jpg',
      'b.JPEG',
      'c.png',
      'd.tiff',
      'e.TIF',
      'f.webp',
      'g.Jpg',
    );
    await expect(validateGalleryFormats(dir)).resolves.toBeUndefined();
  });

  it('ignores sidecars, Markdown, hidden files, and extensionless files', async () => {
    await touch(
      'a.jpg',
      'a.yaml',
      'b.yml',
      'notes.md',
      '.DS_Store',
      '.gitkeep',
      'README',
    );
    await expect(validateGalleryFormats(dir)).resolves.toBeUndefined();
  });

  it('ignores files that are not images, like OS and editor files (obscura-skop)', async () => {
    await touch(
      'a.jpg',
      'Thumbs.db',
      'desktop.ini',
      'a.xmp',
      'notes.txt',
      '~$draft.docx',
      'a.jpg.tmp',
    );
    await expect(validateGalleryFormats(dir)).resolves.toBeUndefined();
  });

  it.each([
    'shot.heic',
    'shot.CR2',
    'shot.NEF',
    'shot.dng',
    'shot.ARW',
    'shot.gif',
    'shot.avif',
    'shot.psd',
  ])('rejects %s with the offending path and a hint', async (name) => {
    await touch('fine.jpg', name);
    const error: unknown = await validateGalleryFormats(dir).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(UnsupportedImageFormatError);
    const err = error as UnsupportedImageFormatError;
    expect(err.filePath).toBe(resolve(dir, name));
    expect(err.message).toContain(resolve(dir, name));
    expect(err.message).toContain('JPEG, PNG, TIFF, or WebP');
  });

  it('treats a missing gallery directory as empty', async () => {
    await expect(
      validateGalleryFormats(resolve(dir, 'does-not-exist')),
    ).resolves.toBeUndefined();
  });
});

describe('validateAllGalleryFormats', () => {
  let photosDir: string;

  beforeEach(async () => {
    photosDir = await mkdtemp(join(tmpdir(), 'obscura-formats-all-'));
    await mkdir(resolve(photosDir, 'good'));
    await mkdir(resolve(photosDir, 'bad'));
    await writeFile(resolve(photosDir, 'good', 'a.jpg'), '');
    await writeFile(resolve(photosDir, 'bad', 'b.heic'), '');
  });

  afterEach(async () => {
    await rm(photosDir, { recursive: true, force: true });
  });

  it('fails when any configured gallery contains an unsupported file', async () => {
    await expect(
      validateAllGalleryFormats(photosDir, ['good', 'bad']),
    ).rejects.toThrow(UnsupportedImageFormatError);
  });

  it('only checks galleries listed in the config', async () => {
    await expect(
      validateAllGalleryFormats(photosDir, ['good']),
    ).resolves.toBeUndefined();
  });
});

// Error policy (CLAUDE.md): unsupported image formats fail the build.
describe('build with an unsupported image format', () => {
  let siteDir: string;

  beforeEach(async () => {
    siteDir = await mkdtemp(join(tmpdir(), 'obscura-formats-build-'));
    await cp(FIXTURE_DIR, siteDir, { recursive: true });
    await mkdir(resolve(siteDir, 'themes'), { recursive: true });
    await symlink(THEME_SRC, resolve(siteDir, 'themes', 'editorial'));
  });

  afterEach(async () => {
    await rm(siteDir, { recursive: true, force: true });
  });

  it('fails the build', async () => {
    await writeFile(
      resolve(siteDir, 'site', 'content', 'photos', 'test-gallery', 'x.heic'),
      '',
    );
    await expect(build(siteDir)).rejects.toThrow(UnsupportedImageFormatError);
  });
});
