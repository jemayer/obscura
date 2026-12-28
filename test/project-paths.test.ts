import { afterEach, describe, expect, it } from 'vitest';
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from '../src/build.js';
import { errorText, projectPaths, renderMessage } from '../src/messages.js';
import { createDevReporter } from '../src/reporters/dev.js';
import { failureMessage } from '../src/reporters/plain.js';
import { validateContent } from '../src/validate-content.js';

// Messages show paths from the project folder, never absolute ones
// (obscura-nby3)

const FIXTURE_DIR = resolve(import.meta.dirname, 'fixtures', 'site');
const THEME_SRC = resolve(import.meta.dirname, '..', 'themes', 'editorial');
const PHOTOS = 'site/content/photos/test-gallery';
const POST = 'site/content/posts/bad.md';

const dirs: string[] = [];

async function site(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'obscura-paths-'));
  dirs.push(dir);
  await cp(FIXTURE_DIR, dir, { recursive: true });
  await mkdir(resolve(dir, 'themes'), { recursive: true });
  await symlink(THEME_SRC, resolve(dir, 'themes', 'editorial'));
  return dir;
}

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })),
  );
});

type Break = (
  write: (path: string, text: string) => Promise<void>,
  dir: string,
) => Promise<void>;

const CASES: readonly (readonly [string, Break, string])[] = [
  [
    'an unsupported image format',
    (write) => write(`${PHOTOS}/a.psd`, ''),
    `Unsupported image format: ${PHOTOS}/a.psd.`,
  ],
  [
    'a post without a date',
    (write) => write(POST, '---\ntitle: T\n---\n'),
    `Invalid frontmatter in ${POST}:`,
  ],
  [
    'a post with an invalid date',
    (write) => write(POST, '---\ntitle: T\ndate: soon\n---\n'),
    `Invalid date in frontmatter of ${POST}`,
  ],
  [
    'a page without a title',
    (write) => write('site/content/pages/bad.md', '---\na: b\n---\n'),
    'Invalid frontmatter in site/content/pages/bad.md:',
  ],
  [
    'a photo that does not exist',
    (write) =>
      write(
        POST,
        '---\ntitle: T\ndate: 2026-01-01\n---\n{{< photo "nope" >}}\n',
      ),
    `Error in ${POST}: Photo not found: "nope"`,
  ],
  [
    'two photos with the same slug',
    (_, dir) =>
      cp(
        resolve(dir, PHOTOS, 'test-photo.jpg'),
        resolve(dir, PHOTOS, 'test_photo.jpg'),
      ),
    `"${PHOTOS}/test_photo.jpg" conflicts with "${PHOTOS}/test-photo.jpg"`,
  ],
  [
    'a missing site.yaml',
    (_, dir) => rm(resolve(dir, 'site/config/site.yaml')),
    'Config file not found: site/config/site.yaml',
  ],
  [
    'an unknown theme',
    (write) => write('site/config/site.yaml', 'theme: nope\n'),
    'Searched:\n  site/themes/nope\n  themes/nope\n',
  ],
  [
    'a theme without a manifest',
    async (write, dir) => {
      await mkdir(resolve(dir, 'site/themes/nope'), { recursive: true });
      await write('site/config/site.yaml', 'theme: nope\n');
    },
    'Could not read theme manifest at site/themes/nope/manifest.yaml.',
  ],
  [
    'an invalid theme manifest',
    async (write, dir) => {
      await mkdir(resolve(dir, 'site/themes/nope'), { recursive: true });
      await write('site/themes/nope/manifest.yaml', 'name: x\n');
      await write('site/config/site.yaml', 'theme: nope\n');
    },
    'Invalid theme manifest at site/themes/nope/manifest.yaml',
  ],
];

describe('errors show paths from the project folder', () => {
  it.each(CASES)('%s', async (_name, breakIt, expected) => {
    const dir = await site();
    await breakIt((path, text) => writeFile(resolve(dir, path), text), dir);

    const error: unknown = await build(dir).then(
      () => undefined,
      (e: unknown) => e,
    );
    const shown = renderMessage(failureMessage(error, 'Build failed', dir));
    expect(shown).toContain(expected);
    expect(shown).not.toContain(dir);

    const validated: string[] = [];
    const add = (line: string): void => void validated.push(line);
    expect(
      await validateContent(dir, { log: add, warn: add, error: add }),
    ).toBe(false);
    expect(validated.join('\n')).toContain(expected.split('\n')[0]);
    expect(validated.join('\n')).not.toContain(dir);
  });

  it('a changed file in npm run dev', () => {
    const lines: string[] = [];
    const add = (line: string): void => void lines.push(line);
    createDevReporter(
      { log: add, warn: add, error: add },
      { projectDir: '/home/jane/site' },
    ).changed('/home/jane/site/site/content/posts/a.md');
    expect(lines).toContain('↻ Change detected: site/content/posts/a.md');
  });
});

describe('projectPaths', () => {
  it('shortens every path below the project folder', () => {
    expect(projectPaths('"/p/a/x" and /p/a/y', '/p/a')).toBe('"x" and y');
  });

  it('leaves other paths alone', () => {
    const text = '/p/ab/x, /other/p/a/x, https://a.example/p/a/x';
    expect(projectPaths(text, '/p/a')).toBe(text);
  });

  it('changes nothing when the project is the root folder', () => {
    expect(projectPaths('/etc/x', '/')).toBe('/etc/x');
  });

  it('reads the text of an error, or anything else thrown', () => {
    expect(errorText(new Error("open '/p/a/x'"), '/p/a')).toBe("open 'x'");
    expect(errorText('boom', '/p/a')).toBe('boom');
  });
});
