import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { initSite } from '../src/init-site.js';

// init never touches a site/ that has something in it (obscura-c36k)

const EXAMPLES = resolve(import.meta.dirname, '..', 'examples');

let project: string;
let output: string[];
const out = {
  log: (line: string): void => void output.push(line),
  warn: (line: string): void => void output.push(line),
  error: (line: string): void => void output.push(line),
};

const write = async (path: string, text: string): Promise<void> => {
  await mkdir(dirname(join(project, path)), { recursive: true });
  await writeFile(join(project, path), text);
};

beforeEach(async () => {
  output = [];
  project = await mkdtemp(join(tmpdir(), 'obscura-init-'));
  await cp(EXAMPLES, join(project, 'examples'), { recursive: true });
});

afterEach(async () => {
  await rm(project, { recursive: true, force: true });
});

describe('initSite', () => {
  it('copies the example site, also into an empty site/', async () => {
    await mkdir(join(project, 'site'));
    expect(await initSite(project, out)).toBe(true);
    for (const path of ['config/site.yaml', 'content/pages/about.md']) {
      expect(existsSync(join(project, 'site', path))).toBe(true);
    }
  });

  it.each([
    'site/config/site.yaml',
    'site/config/galleries.yaml',
    'site/content/pages/about.md',
  ])('changes nothing when there is already a %s', async (path) => {
    await write(path, 'mine');
    expect(await initSite(project, out)).toBe(false);
    expect(await readFile(join(project, path), 'utf-8')).toBe('mine');
    expect(existsSync(join(project, 'site', 'content', 'posts'))).toBe(false);
  });

  it('says what to do', async () => {
    await write('site/config/galleries.yaml', 'mine');
    await initSite(project, out);
    expect(output.join('\n')).toBe(
      '✗ site/ already has something in it, so nothing was copied.\n' +
        '  To start with the example site, move site/ away first. To keep your files, add what is missing yourself, e.g. site/config/site.yaml.',
    );
  });
});
