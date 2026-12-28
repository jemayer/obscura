import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  access,
  mkdir,
  mkdtemp,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { orphanedSidecarWarnings } from '../src/orphaned-sidecars.js';
import { renderMessage } from '../src/messages.js';

// Sidecars whose photo is gone (obscura-iuef)

const HINT =
  '  Photo renamed? Rename its old sidecar to match, replacing a newly generated one. Photo deleted? Delete the sidecar too.';

let photosDir: string;

const add = async (gallery: string, ...files: string[]): Promise<void> => {
  await mkdir(join(photosDir, gallery), { recursive: true });
  for (const file of files) {
    await writeFile(join(photosDir, gallery, file), '');
  }
};

const warningsFor = async (...slugs: string[]): Promise<string[]> =>
  (await orphanedSidecarWarnings(photosDir, slugs)).map(renderMessage);

beforeEach(async () => {
  photosDir = await mkdtemp(join(tmpdir(), 'obscura-orphans-'));
});

afterEach(async () => {
  await rm(photosDir, { recursive: true, force: true });
});

describe('orphanedSidecarWarnings', () => {
  it('names a sidecar without a photo', async () => {
    await add('usa', 'kept.jpg', 'kept.yaml', 'gone.yaml');
    expect(await warningsFor('usa')).toEqual([
      '⚠ 1 sidecar in site/content/photos/usa/ has no photo of the same name:\n' +
        `  - gone.yaml\n${HINT}`,
    ]);
  });

  it('lists all of a gallery in one warning, by name', async () => {
    await add('usa', 'kept.jpg', 'kept.yaml', 'b.yaml', 'a.yaml');
    expect(await warningsFor('usa')).toEqual([
      '⚠ 2 sidecars in site/content/photos/usa/ have no photo of the same name:\n' +
        `  - a.yaml\n  - b.yaml\n${HINT}`,
    ]);
  });

  it('sums up a gallery that has sidecars but no photos', async () => {
    await add('usa', 'a.yaml', 'b.yaml');
    await add('berlin', 'c.yaml');
    expect(await warningsFor('usa', 'berlin')).toEqual([
      '⚠ site/content/photos/usa/ has 2 sidecars but no photos.\n' +
        '  Copy the photos into the folder; the gallery stays empty until then.',
      '⚠ site/content/photos/berlin/ has 1 sidecar but no photos.\n' +
        '  Copy the photos into the folder; the gallery stays empty until then.',
    ]);
  });

  it('accepts every photo format, in upper case too', async () => {
    await add('usa', 'a.JPG', 'a.yaml', 'b.webp', 'b.yaml', 'c.tif', 'c.yaml');
    expect(await warningsFor('usa')).toEqual([]);
  });

  it('ignores files that are not sidecars', async () => {
    await add('usa', 'a.jpg', 'index.md', 'b.ref.yaml', '._a.yaml', 'x.yml');
    await mkdir(join(photosDir, 'usa', 'folder.yaml'));
    expect(await warningsFor('usa')).toEqual([]);
  });

  it('ignores a gallery without a folder', async () => {
    expect(await warningsFor('nope')).toEqual([]);
  });

  // macOS and Windows find photo.yaml for PHOTO.jpg, Linux doesn't
  it('agrees with the file system on names that differ in case', async () => {
    await add('usa', 'PHOTO.jpg', 'photo.yaml');
    const found = await access(join(photosDir, 'usa', 'PHOTO.yaml')).then(
      () => true,
      () => false,
    );
    expect(await warningsFor('usa')).toHaveLength(found ? 0 : 1);
  });

  it('warns once after a photo was renamed', async () => {
    await add('usa', 'old.jpg', 'old.yaml');
    await rename(
      join(photosDir, 'usa', 'old.jpg'),
      join(photosDir, 'usa', 'new.jpg'),
    );
    await add('usa', 'new.yaml'); // what the build generates
    const warnings = await warningsFor('usa');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('  - old.yaml\n');
    expect(warnings[0]).not.toContain('new.yaml');
  });
});
