import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { siteIsEmpty } from '../src/site-folder.js';

// init and recover only write into an empty site/ (obscura-49bp, obscura-c36k)

describe('siteIsEmpty', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'obscura-site-folder-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('accepts a folder without site/, or with an empty one', async () => {
    expect(await siteIsEmpty(dir)).toBe(true);
    expect(await siteIsEmpty(join(dir, 'missing'))).toBe(true);
    await mkdir(join(dir, 'site'));
    expect(await siteIsEmpty(dir)).toBe(true);
  });

  it('refuses a site/ with anything in it', async () => {
    await mkdir(join(dir, 'site'));
    await writeFile(join(dir, 'site', 'notes.txt'), '');
    expect(await siteIsEmpty(dir)).toBe(false);
  });
});
