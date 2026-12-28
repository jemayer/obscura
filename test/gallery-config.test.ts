import { afterEach, describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { loadGalleryConfigWithWarnings } from '../src/config.js';
import { renderMessage } from '../src/messages.js';

// A gallery's listed follows the same rule as a photo's: only false unlists;
// anything else, an empty value too, stays listed and warns (obscura-cgf1).

const dirs: string[] = [];
afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })),
  );
});

async function project(galleriesYaml: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'obscura-galleries-'));
  dirs.push(dir);
  await mkdir(resolve(dir, 'site', 'config'), { recursive: true });
  await writeFile(
    resolve(dir, 'site', 'config', 'galleries.yaml'),
    galleriesYaml,
  );
  return dir;
}

const YAML = `galleries:
  - slug: missing
    title: Missing
  - slug: empty
    title: Empty
    listed:
  - slug: hidden
    title: Hidden
    listed: false
  - slug: zero
    title: Zero
    listed: 0
  - slug: quoted
    title: Quoted
    listed: "false"
`;

describe('listed in galleries.yaml', () => {
  it('unlists a gallery only for listed: false', async () => {
    const { config } = await loadGalleryConfigWithWarnings(await project(YAML));
    expect(
      Object.fromEntries(config.galleries.map((g) => [g.slug, g.listed])),
    ).toEqual({
      missing: true,
      empty: true,
      hidden: false,
      zero: true,
      quoted: true,
    });
  });

  it('warns about each value it cannot read', async () => {
    const { warnings } = await loadGalleryConfigWithWarnings(
      await project(YAML),
    );
    expect(warnings.map(renderMessage)).toEqual([
      '⚠ site/config/galleries.yaml: listed must be true or false for gallery "empty", so it stays listed.\n' +
        '  Write listed: false, without quotes, to unlist the gallery.',
      '⚠ site/config/galleries.yaml: listed must be true or false for gallery "zero", so it stays listed.\n' +
        '  Write listed: false, without quotes, to unlist the gallery.',
      '⚠ site/config/galleries.yaml: listed must be true or false for gallery "quoted", so it stays listed.\n' +
        '  Write listed: false, without quotes, to unlist the gallery.',
    ]);
  });
});
