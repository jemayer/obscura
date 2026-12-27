import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { resolve, join } from 'node:path';
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { build } from '../src/build.js';
import { renderMessage } from '../src/messages.js';
import type { BuildResult } from '../src/build.js';

// EXIF findings come back as data, one per photo, so the command line can
// show one summary line or the whole list (obscura-5mi8).

const FIXTURE_DIR = resolve(import.meta.dirname, 'fixtures', 'site');
const THEME_SRC = resolve(import.meta.dirname, '..', 'themes', 'editorial');

let siteDir: string;
let photo: string;
let filled: string;
let result: BuildResult;

beforeAll(async () => {
  siteDir = await mkdtemp(join(tmpdir(), 'obscura-exif-warnings-'));
  await cp(FIXTURE_DIR, siteDir, { recursive: true });
  await mkdir(resolve(siteDir, 'themes'), { recursive: true });
  await symlink(THEME_SRC, resolve(siteDir, 'themes', 'editorial'));

  // No EXIF and no sidecar: sidecar generation and gallery loading both
  // read it
  photo = resolve(
    siteDir,
    'site',
    'content',
    'photos',
    'test-gallery',
    'no-exif.jpg',
  );
  await sharp({
    create: { width: 40, height: 30, channels: 3, background: '#888' },
  })
    .jpeg()
    .toFile(photo);

  // No EXIF either, but its sidecar fills date, camera and lens
  filled = resolve(photo, '..', 'filled.jpg');
  await sharp({
    create: { width: 40, height: 30, channels: 3, background: '#888' },
  })
    .jpeg()
    .toFile(filled);
  await writeFile(
    resolve(photo, '..', 'filled.yaml'),
    'title: Filled\ndate: 2024-05-01\ncamera: Test Cam\nlens: Test Lens\n',
  );

  result = await build(siteDir);
}, 60_000);

afterAll(async () => {
  await rm(siteDir, { recursive: true, force: true });
});

describe('EXIF warnings in the build result', () => {
  it('reports a photo once, even when its sidecar was just written', () => {
    const forPhoto = result.exifWarnings.filter((w) => w.filePath === photo);
    expect(forPhoto).toEqual([{ filePath: photo, issues: ['no EXIF data'] }]);
  });

  it('leaves out a photo whose sidecar fills date, camera and lens', () => {
    expect(result.exifWarnings.map((w) => w.filePath)).not.toContain(filled);
  });

  it('keeps them out of the other warnings', () => {
    expect(result.messages.map(renderMessage).join('\n')).not.toMatch(/EXIF/u);
  });
});
