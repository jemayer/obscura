import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { join } from 'node:path';
import {
  mkdir,
  mkdtemp,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { galleryFolderWarnings as messagesFor } from '../src/gallery-folders.js';
import { renderMessage } from '../src/messages.js';

/** The warnings as they are shown. */
const galleryFolderWarnings = async (
  ...args: Parameters<typeof messagesFor>
): Promise<string[]> => (await messagesFor(...args)).map(renderMessage);

const noEntry = (name: string, count: string): string =>
  `⚠ Folder site/content/photos/${name}/ has ${count} but no gallery configuration.\n` +
  `  Add an entry to site/config/galleries.yaml (slug: ${name}) for the gallery to build.`;

const caseMismatch = (folder: string, slug: string): string =>
  `⚠ Folder ${folder}/ and slug "${slug}" in galleries.yaml differ in case.\n` +
  '  This works on macOS and Windows, on Linux the gallery will stay empty. Rename one so they match.';

const noFolder = (slug: string): string =>
  `⚠ Gallery "${slug}" in site/config/galleries.yaml has no folder.\n` +
  `  Create site/content/photos/${slug}/ for its photos, or remove the entry.`;

describe('galleryFolderWarnings', () => {
  let root: string;
  let photosDir: string;

  /** A folder under photosDir holding the given (empty) files. */
  async function folder(name: string, ...files: string[]): Promise<void> {
    await mkdir(join(photosDir, name), { recursive: true });
    for (const file of files) await writeFile(join(photosDir, name, file), '');
  }

  beforeEach(async () => {
    // realpath: on macOS, tmpdir() is a symlink (/var → /private/var).
    root = await realpath(await mkdtemp(join(tmpdir(), 'obscura-folders-')));
    photosDir = join(root, 'photos');
    await mkdir(photosDir);
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('says nothing when folders and slugs match', async () => {
    await folder('sample', 'a.jpg');
    await folder('usa', 'b.jpg');
    expect(await galleryFolderWarnings(photosDir, ['sample', 'usa'])).toEqual(
      [],
    );
  });

  it('warns about a folder with photos but no entry', async () => {
    const files = Array.from({ length: 12 }, (_, i) => `p${String(i)}.jpg`);
    await folder('berlin', ...files);
    expect(await galleryFolderWarnings(photosDir, [])).toEqual([
      noEntry('berlin', '12 photos'),
    ]);
  });

  it('says "1 photo" for a single photo', async () => {
    await folder('berlin', 'one.jpg');
    expect(await galleryFolderWarnings(photosDir, [])).toEqual([
      noEntry('berlin', '1 photo'),
    ]);
  });

  it('ignores empty folders and folders without photo files', async () => {
    await folder('empty');
    await folder('notes', 'readme.txt');
    expect(await galleryFolderWarnings(photosDir, [])).toEqual([]);
  });

  it('says nothing about an entry whose folder is still empty', async () => {
    await folder('empty');
    expect(await galleryFolderWarnings(photosDir, ['empty'])).toEqual([]);
  });

  it('ignores hidden folders and files at the top level', async () => {
    await folder('.git', 'x.jpg');
    await writeFile(join(photosDir, 'index.md'), '');
    await writeFile(join(photosDir, '.DS_Store'), '');
    await writeFile(join(photosDir, 'stray.jpg'), '');
    expect(await galleryFolderWarnings(photosDir, [])).toEqual([]);
  });

  it('warns once about a case mismatch', async () => {
    await folder('Berlin', 'a.jpg');
    expect(await galleryFolderWarnings(photosDir, ['berlin'])).toEqual([
      caseMismatch('Berlin', 'berlin'),
    ]);
  });

  it('warns about an entry without a folder', async () => {
    expect(await galleryFolderWarnings(photosDir, ['berlin'])).toEqual([
      noFolder('berlin'),
    ]);
  });

  it('skips entries without folders when checkMissingFolders is false', async () => {
    expect(
      await galleryFolderWarnings(photosDir, ['post-assets'], {
        checkMissingFolders: false,
      }),
    ).toEqual([]);
  });

  it('does not throw when the photos folder is missing', async () => {
    expect(await galleryFolderWarnings(join(root, 'nope'), ['berlin'])).toEqual(
      [noFolder('berlin')],
    );
  });

  it('counts a symlinked folder as a gallery folder', async () => {
    await mkdir(join(root, 'real'));
    await writeFile(join(root, 'real', 'a.jpg'), '');
    await symlink(join(root, 'real'), join(photosDir, 'linked'));
    expect(await galleryFolderWarnings(photosDir, ['linked'])).toEqual([]);
  });

  it('matches names that differ only in Unicode normalization', async () => {
    await folder('köln'.normalize('NFD'), 'a.jpg');
    expect(
      await galleryFolderWarnings(photosDir, ['köln'.normalize('NFC')]),
    ).toEqual([]);
  });

  it('lists folder warnings by name, then entries in file order', async () => {
    await folder('zeta', 'a.jpg');
    await folder('alpha', 'a.jpg');
    expect(await galleryFolderWarnings(photosDir, ['gone2', 'gone1'])).toEqual([
      noEntry('alpha', '1 photo'),
      noEntry('zeta', '1 photo'),
      noFolder('gone2'),
      noFolder('gone1'),
    ]);
  });
});
