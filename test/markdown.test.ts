import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  extractShortcodes,
  resolveShortcodes,
  loadHomepageContent,
  loadPage,
  loadGalleryContent,
} from '../src/markdown.js';
import { SlugIndex } from '../src/slugs.js';

describe('extractShortcodes', () => {
  it('extracts photo shortcodes from content', () => {
    const content =
      'Some text {{< photo "mono/rain" >}} more text {{< photo "sunset" >}}';
    expect(extractShortcodes(content)).toEqual(['mono/rain', 'sunset']);
  });

  it('returns empty array when no shortcodes present', () => {
    expect(extractShortcodes('Just regular text')).toEqual([]);
  });

  it('handles shortcodes with varying whitespace', () => {
    const content = '{{<  photo  "test"  >}}';
    expect(extractShortcodes(content)).toEqual(['test']);
  });
});

describe('resolveShortcodes', () => {
  it('resolves valid shortcode slugs', () => {
    const index = new SlugIndex();
    index.register('mono', 'rain.jpg', '/photos/mono/rain.jpg');

    const resolved = resolveShortcodes(['mono/rain'], index, 'test.md');
    expect(resolved).toEqual(['mono/rain']);
  });

  it('resolves bare slugs when unambiguous', () => {
    const index = new SlugIndex();
    index.register('mono', 'rain.jpg', '/photos/mono/rain.jpg');

    const resolved = resolveShortcodes(['rain'], index, 'test.md');
    expect(resolved).toEqual(['mono/rain']);
  });

  it('throws on non-existent photo slug', () => {
    const index = new SlugIndex();
    expect(() => resolveShortcodes(['nope'], index, 'test.md')).toThrow();
  });

  it('throws on ambiguous slug', () => {
    const index = new SlugIndex();
    index.register('mono', 'sunset.jpg', '/photos/mono/sunset.jpg');
    index.register('color', 'sunset.jpg', '/photos/color/sunset.jpg');

    expect(() => resolveShortcodes(['sunset'], index, 'test.md')).toThrow(
      'Ambiguous',
    );
  });
});

describe('loadGalleryContent', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'obscura-gallery-md-'));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('returns rendered HTML when index.md exists', async () => {
    await writeFile(
      join(tempDir, 'index.md'),
      '# Hello\n\nSome **bold** text.',
      'utf-8',
    );
    const result = await loadGalleryContent(tempDir, new SlugIndex(), '');
    expect(result).toContain('<h1>Hello</h1>');
    expect(result).toContain('<strong>bold</strong>');
  });

  it('returns undefined when index.md does not exist', async () => {
    const result = await loadGalleryContent(tempDir, new SlugIndex(), '');
    expect(result).toBeUndefined();
  });

  it('returns undefined when gallery dir does not exist', async () => {
    const result = await loadGalleryContent(
      join(tempDir, 'nonexistent'),
      new SlugIndex(),
      '',
    );
    expect(result).toBeUndefined();
  });

  it('applies base path to links', async () => {
    await writeFile(join(tempDir, 'index.md'), '[About](/about/)', 'utf-8');
    const result = await loadGalleryContent(
      tempDir,
      new SlugIndex(),
      '/portfolio',
    );
    expect(result).toContain('href="/portfolio/about/"');
  });
});

// Pages, the homepage text and gallery texts check their shortcodes like
// posts do (obscura-xrzq)
describe('shortcodes outside posts', () => {
  let tempDir: string;
  const index = new SlugIndex();
  index.register('mono', 'rain.jpg', '/a.jpg');
  index.register('mono', 'sunset.jpg', '/b.jpg');
  index.register('travel', 'sunset.jpg', '/c.jpg');

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'obscura-shortcodes-'));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  const loaders = [
    [
      'a page',
      'about.md',
      () => loadPage(join(tempDir, 'about.md'), index, ''),
    ],
    [
      'the homepage text',
      'index.md',
      () => loadHomepageContent(tempDir, index, ''),
    ],
    [
      'a gallery text',
      'index.md',
      () => loadGalleryContent(tempDir, index, ''),
    ],
  ] as const;

  const write = (file: string, slug: string): Promise<void> =>
    writeFile(
      join(tempDir, file),
      `---\ntitle: Test\n---\n\n{{< photo "${slug}" >}}\n`,
    );

  it.each(loaders)('accepts a known photo in %s', async (_, file, load) => {
    await write(file, 'rain');
    await expect(load()).resolves.toBeDefined();
  });

  it.each(loaders)('rejects an unknown photo in %s', async (_, file, load) => {
    await write(file, 'mono/nope');
    await expect(load()).rejects.toThrow(
      `Error in ${join(tempDir, file)}: Photo not found: "mono/nope"`,
    );
  });

  it.each(loaders)(
    'rejects an ambiguous bare slug in %s',
    async (_, file, load) => {
      await write(file, 'sunset');
      await expect(load()).rejects.toThrow('Ambiguous photo slug "sunset"');
    },
  );
});
