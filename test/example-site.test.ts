import { describe, it, expect } from 'vitest';
import { readdir, readFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import exifr from 'exifr';
import sharp from 'sharp';
import { parse as parseYaml } from 'yaml';

// The example site ships the maintainer's own photographs. They are all
// rights reserved, not MIT like the code, and must not carry GPS positions
// (obscura-dsza). This pins both, so swapping a photo can't undo them.

const PHOTOS = resolve(
  import.meta.dirname,
  '..',
  'examples',
  'default-site',
  'site',
  'content',
  'photos',
);

async function examplePhotos(): Promise<readonly string[]> {
  const galleries = (await readdir(PHOTOS, { withFileTypes: true }))
    .filter((d) => d.isDirectory() && d.name !== 'post-assets')
    .map((d) => d.name);
  const files: string[] = [];
  for (const gallery of galleries) {
    for (const name of await readdir(join(PHOTOS, gallery))) {
      if (/\.jpe?g$/i.test(name)) files.push(join(PHOTOS, gallery, name));
    }
  }
  return files;
}

function sidecarOf(photo: string): string {
  return photo.replace(/\.jpe?g$/i, '.yaml');
}

describe('example site photos', () => {
  it('marks every example photo all rights reserved', async () => {
    const photos = await examplePhotos();
    expect(photos.length).toBeGreaterThan(0);
    for (const photo of photos) {
      const sidecar = parseYaml(
        await readFile(sidecarOf(photo), 'utf8'),
      ) as Record<string, unknown>;
      expect(sidecar['license'], photo).toBe('all-rights-reserved');
      expect(sidecar['photographer'], photo).toBe('Jens Comiotto-Mayer');
      expect(sidecar['gps_lat'] ?? null, photo).toBeNull();
      expect(sidecar['gps_lon'] ?? null, photo).toBeNull();
    }
  });

  it('ships example photos without GPS', async () => {
    for (const photo of await examplePhotos()) {
      const parsed = (await exifr.parse(await readFile(photo), {
        gps: true,
      })) as Record<string, unknown> | undefined;
      expect(parsed?.['latitude'], photo).toBeUndefined();
      expect(parsed?.['GPSLatitude'], photo).toBeUndefined();
    }
  });

  it('has the usa gallery with 8 photos', async () => {
    const usa = (await examplePhotos()).filter(
      (p) => basename(dirname(p)) === 'usa',
    );
    expect(usa).toHaveLength(8);
  });

  // Everyone who clones Obscura downloads these: 1600 px at most on the
  // long side, and small files. The five original samples stay as committed
  // at 2048 px: git keeps every old version, so shrinking them would make a
  // full clone bigger, not smaller.
  const COMMITTED_AT_2048 = new Set([
    'sample-01.jpg',
    'sample-02.jpg',
    'sample-03.jpg',
    'sample-05.jpg',
    'sample-06.jpg',
  ]);

  it('keeps every new example photo small', async () => {
    const photos = (await examplePhotos()).filter(
      (p) => !COMMITTED_AT_2048.has(basename(p)),
    );
    expect(photos).toHaveLength(9);
    for (const photo of photos) {
      const { width, height } = await sharp(photo).metadata();
      expect(Math.max(width, height), photo).toBeLessThanOrEqual(1600);
      const bytes = (await readFile(photo)).byteLength;
      expect(bytes, photo).toBeLessThanOrEqual(500 * 1024);
    }
  });
});
