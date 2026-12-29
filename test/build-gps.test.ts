import { afterEach, describe, expect, it } from 'vitest';
import {
  appendFile,
  cp,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { build } from '../src/build.js';

// Coordinates give away where a photo was taken, so they reach a sidecar
// only when site.yaml says so, and nothing but the sidecar (obscura-0fku).

const FIXTURE_DIR = resolve(import.meta.dirname, 'fixtures', 'site');
const THEME_SRC = resolve(import.meta.dirname, '..', 'themes', 'editorial');

let siteDir: string;

afterEach(async () => {
  await rm(siteDir, { recursive: true, force: true });
});

/** Builds with `setting` added to site.yaml; what the sidecars say then. */
async function buildWith(setting: string): Promise<{
  readonly fresh: string;
  readonly existing: string;
  readonly freshPage: string;
  readonly existingPage: string;
}> {
  siteDir = await mkdtemp(join(tmpdir(), 'obscura-gps-'));
  await cp(FIXTURE_DIR, siteDir, { recursive: true });
  await mkdir(resolve(siteDir, 'themes'), { recursive: true });
  // The page shows whatever coordinates reach the templates
  const themeDir = resolve(siteDir, 'themes', 'editorial');
  await cp(THEME_SRC, themeDir, { recursive: true });
  const template = resolve(themeDir, 'templates', 'photo.html');
  const marker =
    '{% block content %}<!-- gps:{{ photo.metadata.gps_lat }}:{{ photo.metadata.gps_lon }} -->';
  const original = await readFile(template, 'utf8');
  await writeFile(template, original.replace('{% block content %}', marker));
  await appendFile(
    resolve(siteDir, 'site', 'config', 'site.yaml'),
    `\n${setting}\n`,
  );
  const gallery = resolve(siteDir, 'site/content/photos/test-gallery');
  for (const name of ['fresh', 'existing']) {
    await sharp({
      create: { width: 40, height: 30, channels: 3, background: '#888' },
    })
      .withExif({
        IFD0: { Model: 'X' },
        IFD3: {
          GPSLatitudeRef: 'N',
          GPSLatitude: '52/1 30/1 0/1',
          GPSLongitudeRef: 'E',
          GPSLongitude: '13/1 24/1 0/1',
        },
      })
      .jpeg()
      .toFile(resolve(gallery, `${name}.jpg`));
  }
  await writeFile(
    resolve(gallery, 'existing.yaml'),
    'title: Old\ngps_lat:\ngps_lon:\n',
  );
  await build(siteDir);
  const read = (path: string): Promise<string> => readFile(path, 'utf8');
  const pageOf = (name: string): Promise<string> =>
    read(resolve(siteDir, 'dist/photography/test-gallery', name, 'index.html'));
  return {
    fresh: await read(resolve(gallery, 'fresh.yaml')),
    existing: await read(resolve(gallery, 'existing.yaml')),
    freshPage: await pageOf('fresh'),
    existingPage: await pageOf('existing'),
  };
}

describe('read_gps_from_files', () => {
  it('writes the coordinates into new sidecars when true', async () => {
    const { fresh, freshPage } = await buildWith('read_gps_from_files: true');
    expect(fresh).toContain('\ngps_lat: 52.5\ngps_lon: 13.4\n');
    // Proves that the test sees what themes get
    expect(freshPage).toContain('<!-- gps:52.5:13.4 -->');
  }, 60_000);

  it('leaves existing sidecars and their pages without them', async () => {
    const { existing, existingPage } = await buildWith(
      'read_gps_from_files: true',
    );
    expect(existing).toBe('title: Old\ngps_lat:\ngps_lon:\n');
    expect(existingPage).toContain('<!-- gps:: -->');
  }, 60_000);

  it.each(['', 'read_gps_from_files: false', 'read_gps_from_files: "true"'])(
    'reads nothing with "%s"',
    async (setting) => {
      const { fresh } = await buildWith(setting);
      expect(fresh).toMatch(/\ngps_lat:\s*\ngps_lon:\s*\n/u);
    },
    60_000,
  );
});
