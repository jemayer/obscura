import { afterEach, describe, expect, it } from 'vitest';
import { resolve, join } from 'node:path';
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { loadGalleryConfig } from '../src/config.js';
import { validateContent } from '../src/validate-content.js';

// npm run validate: the content checks, without image processing.

const FIXTURE_DIR = resolve(import.meta.dirname, 'fixtures', 'site');
const THEME_SRC = resolve(import.meta.dirname, '..', 'themes', 'editorial');

const dirs: string[] = [];

/** A copy of the test site, with the editorial theme. */
async function site(): Promise<string> {
  // realpath: on macOS, tmpdir() is a symlink (/var → /private/var)
  const dir = await realpath(
    await mkdtemp(join(tmpdir(), 'obscura-validate-')),
  );
  dirs.push(dir);
  await cp(FIXTURE_DIR, dir, { recursive: true });
  await mkdir(resolve(dir, 'themes'), { recursive: true });
  await symlink(THEME_SRC, resolve(dir, 'themes', 'editorial'));
  return dir;
}

async function run(dir: string): Promise<{
  valid: boolean;
  lines: { stream: 'log' | 'warn' | 'error'; text: string }[];
  screen: string[];
}> {
  const lines: { stream: 'log' | 'warn' | 'error'; text: string }[] = [];
  const valid = await validateContent(dir, {
    log: (text) => lines.push({ stream: 'log', text }),
    warn: (text) => lines.push({ stream: 'warn', text }),
    error: (text) => lines.push({ stream: 'error', text }),
  });
  return { valid, lines, screen: lines.flatMap((l) => l.text.split('\n')) };
}

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })),
  );
});

describe('validateContent', () => {
  it('passes the test site', async () => {
    const { valid, screen } = await run(await site());
    expect(valid).toBe(true);
    expect(screen.at(-1)).toBe('✓ All content valid.');
  });

  it('lists photos without EXIF data relative to the project', async () => {
    const dir = await site();
    await sharp({
      create: { width: 40, height: 30, channels: 3, background: '#888' },
    })
      .jpeg()
      .toFile(resolve(dir, 'site/content/photos/test-gallery/no-exif.jpg'));
    const { valid, screen } = await run(dir);
    expect(valid).toBe(true);
    expect(screen).toContain(
      '  - site/content/photos/test-gallery/no-exif.jpg (no EXIF data)',
    );
    expect(screen.join('\n')).not.toContain(dir);
  });

  it('warns about a photo folder without a gallery entry, like the build', async () => {
    const dir = await site();
    await mkdir(resolve(dir, 'site/content/photos/stray'));
    await sharp({
      create: { width: 40, height: 30, channels: 3, background: '#888' },
    })
      .jpeg()
      .toFile(resolve(dir, 'site/content/photos/stray/a.jpg'));
    const { valid, lines } = await run(dir);
    expect(valid).toBe(true);
    expect(lines).toContainEqual({
      stream: 'warn',
      text: [
        '⚠ Folder site/content/photos/stray/ has 1 photo but no gallery configuration.',
        '  Add an entry to site/config/galleries.yaml (slug: stray) for the gallery to build.',
      ].join('\n'),
    });
  });

  it('warns about a sidecar without its photo, like the build', async () => {
    const dir = await site();
    await writeFile(
      resolve(dir, 'site/content/photos/test-gallery/gone.yaml'),
      'title: Gone\n',
    );
    const { valid, screen } = await run(dir);
    expect(valid).toBe(true);
    expect(screen).toContain(
      '⚠ 1 sidecar in site/content/photos/test-gallery/ has no photo of the same name:',
    );
    expect(screen).toContain('  - gone.yaml');
  });

  it('warns about a listed value it cannot read, like the build', async () => {
    const dir = await site();
    const sidecar = resolve(
      dir,
      'site/content/photos/test-gallery/test-photo.yaml',
    );
    await writeFile(sidecar, 'title: Test Photo\nlisted: "false"\n');
    const { valid, lines } = await run(dir);
    expect(valid).toBe(true);
    expect(lines).toContainEqual({
      stream: 'warn',
      text: [
        '⚠ site/content/photos/test-gallery/test-photo.yaml: listed "false" counts as true.',
        '  Write listed: true or listed: false, without quotes.',
      ].join('\n'),
    });
  });

  it('warns about a value it cannot read, like the build', async () => {
    const dir = await site();
    const sidecar = resolve(
      dir,
      'site/content/photos/test-gallery/test-photo.yaml',
    );
    await writeFile(sidecar, 'title: Test Photo\ntags: street, berlin\n');
    const { valid, lines } = await run(dir);
    expect(valid).toBe(true);
    expect(lines).toContainEqual({
      stream: 'warn',
      text: [
        '⚠ site/content/photos/test-gallery/test-photo.yaml: tags "street, berlin" can\'t be read.',
        '  Write tags as a list, one per line: "- street". A tag with a colon needs double quotes.',
      ].join('\n'),
    });
  });

  it('fails on a broken sidecar and names it once', async () => {
    const dir = await site();
    await writeFile(
      resolve(dir, 'site/content/photos/test-gallery/test-photo.yaml'),
      'title: Berlin: Mitte\n',
    );
    const { valid, lines, screen } = await run(dir);
    expect(valid).toBe(false);
    expect(lines).toContainEqual({
      stream: 'error',
      text: [
        "  ✗ galleries: 1 sidecar can't be read.",
        '    site/content/photos/test-gallery/test-photo.yaml, line 1: Nested mappings are not allowed in compact mappings',
      ].join('\n'),
    });
    expect(screen.filter((l) => l.includes('test-photo.yaml'))).toHaveLength(1);
    expect(screen).toContain(
      '  ✗ blog posts: not checked, fix the galleries first',
    );
  });

  it('warns about a gallery listed value it cannot read', async () => {
    const dir = await site();
    const path = resolve(dir, 'site/config/galleries.yaml');
    await writeFile(
      path,
      (await readFile(path, 'utf8')).replace(
        /(slug: post-assets[\s\S]*?listed: )false/u,
        '$1"false"',
      ),
    );
    const { valid, lines } = await run(dir);
    expect(valid).toBe(true);
    expect(lines).toContainEqual({
      stream: 'warn',
      text: [
        '⚠ site/config/galleries.yaml: listed "false" in gallery "post-assets" counts as true.',
        '  Write listed: true or listed: false, without quotes.',
      ].join('\n'),
    });
  });

  it('warns about an unreadable allow_config_edits', async () => {
    const dir = await site();
    const path = resolve(dir, 'site/config/site.yaml');
    await writeFile(
      path,
      `${await readFile(path, 'utf8')}\nallow_config_edits: 0\n`,
    );
    const { valid, lines } = await run(dir);
    expect(valid).toBe(true);
    expect(lines).toContainEqual({
      stream: 'warn',
      text: [
        '⚠ site/config/site.yaml: allow_config_edits "0" counts as false.',
        '  Configuration changes are off. Write true to allow them.',
      ].join('\n'),
    });
  });

  it('warns about post and page file names that make awkward URLs', async () => {
    const dir = await site();
    const content = resolve(dir, 'site/content');
    await writeFile(
      resolve(content, 'posts/Mein Post.md'),
      '---\ntitle: T\ndate: 2026-01-01\n---\n',
    );
    await writeFile(resolve(content, 'pages/Über.md'), '---\ntitle: T\n---\n');
    await writeFile(resolve(content, 'pages/blog.md'), '---\ntitle: T\n---\n');
    const { valid, screen } = await run(dir);
    expect(valid).toBe(true);
    expect(screen).toContain(
      '  - site/content/posts/Mein Post.md → mein-post.md',
    );
    expect(screen).toContain('  - site/content/pages/Über.md → ueber.md');
    expect(screen).toContain(
      '⚠ Page site/content/pages/blog.md has the same address as the blog overview (/blog/) and replaces it.',
    );
  });

  /** The test site with more settings in site.yaml. */
  const siteWith = async (yaml: string): Promise<string> => {
    const dir = await site();
    const path = resolve(dir, 'site/config/site.yaml');
    await writeFile(path, `${await readFile(path, 'utf8')}\n${yaml}`);
    return dir;
  };

  it('warns about settings without effect, like the build', async () => {
    const { valid, screen } = await run(
      await siteWith(
        'recent_shot_count: 5\nhero_image: test-gallery/nope\nnavigation:\n  - label: Pics\n    url: photografy\n',
      ),
    );
    expect(valid).toBe(true);
    for (const line of [
      '⚠ site/config/site.yaml: unknown setting "recent_shot_count" has no effect.',
      '⚠ site/config/site.yaml: hero_image can\'t be used. Photo not found: "test-gallery/nope"',
      '⚠ site/config/site.yaml: menu entry "Pics" links to "photografy", which is neither a section nor a page.',
    ]) {
      expect(screen).toContain(line);
    }
  });

  it('checks both photos of a hero_image list', async () => {
    const { valid, screen } = await run(
      await siteWith(
        'hero_image:\n  - test-gallery/test-photo\n  - test-gallery/nope\n',
      ),
    );
    expect(valid).toBe(true);
    expect(screen).toContain(
      '⚠ site/config/site.yaml: hero_image can\'t be used. Photo not found: "test-gallery/nope"',
    );
    const twice = await run(
      await siteWith(
        'hero_image: [test-gallery/test-photo, test-gallery/Test-Photo.jpg]\n',
      ),
    );
    expect(twice.screen).toContain(
      '⚠ site/config/site.yaml: hero_image names the photo "test-gallery/Test-Photo.jpg" twice.',
    );
  });

  it('fails on a menu link to a missing page, like the build', async () => {
    const { valid, screen } = await run(
      await siteWith('navigation:\n  - label: FAQ\n    url: page:faq\n'),
    );
    expect(valid).toBe(false);
    expect(screen).toContain(
      '  ✗ navigation: Navigation error: page "faq" not found. Referenced in nav item "FAQ" (url: "page:faq"). Available pages: about',
    );
  });

  it('fails on photos that are no images and names each (obscura-bory)', async () => {
    const dir = await site();
    const photos = 'site/content/photos/test-gallery';
    await writeFile(resolve(dir, photos, 'junk.jpg'), 'junk');
    await writeFile(resolve(dir, photos, 'hidden.jpg'), '');
    await writeFile(resolve(dir, photos, 'hidden.yaml'), 'listed: false\n');
    const { valid, screen } = await run(dir);
    expect(valid).toBe(false);
    for (const name of ['junk.jpg', 'hidden.jpg']) {
      expect(screen).toContain(
        `  ✗ photo files: Can't read photo ${photos}/${name}.`,
      );
    }
  });

  it('warns about gallery fields without effect (obscura-06x4)', async () => {
    const dir = await site();
    await writeFile(
      resolve(dir, 'site/config/galleries.yaml'),
      [
        'galleries:',
        '  - slug: test-gallery',
        '    title: T',
        '    description: D',
        '    layout: gird',
        '  - slug: post-assets',
        '    title: P',
        '    layout: grid',
        '    listd: false',
        '    order: 1',
      ].join('\n'),
    );
    const { valid, lines } = await run(dir);
    expect(valid).toBe(true);
    const warnings = lines.flatMap((l) =>
      l.text.startsWith('⚠') ? [l.text] : [],
    );
    expect(warnings.filter((t) => t.includes('galleries.yaml:'))).toEqual([
      '⚠ site/config/galleries.yaml: layout "gird" in gallery "test-gallery" is unknown, the default layout is used.\n' +
        '  Write masonry or grid.',
      '⚠ site/config/galleries.yaml: unknown field "listd" in gallery "post-assets" has no effect.\n' +
        '  Did you mean "listed"?',
      '⚠ site/config/galleries.yaml: unknown field "order" in gallery "post-assets" has no effect.\n' +
        '  Known fields: slug, title, description, listed, layout.',
    ]);
    const { galleries } = await loadGalleryConfig(dir);
    expect(galleries.map((g) => g.layout)).toEqual([undefined, 'grid']);
  });

  it('warns about a gallery entry without a folder', async () => {
    const dir = await site();
    await writeFile(
      resolve(dir, 'site/config/galleries.yaml'),
      'galleries:\n  - slug: test-gallery\n  - slug: post-assets\n  - slug: missing\n',
    );
    const { screen } = await run(dir);
    expect(screen).toContain(
      '⚠ Gallery "missing" in site/config/galleries.yaml has no folder.',
    );
  });

  it('says how to create a missing galleries.yaml', async () => {
    const dir = await site();
    await rm(resolve(dir, 'site/config/galleries.yaml'));
    const { valid, lines } = await run(dir);
    expect(valid).toBe(false);
    expect(lines).toContainEqual({
      stream: 'error',
      text: [
        '  ✗ galleries.yaml: Config file not found: site/config/galleries.yaml',
        '    Create it with an entry for each folder in site/content/photos/, for example:',
        '      galleries:',
        '        - slug: street',
        '          title: "Street Photography"',
      ].join('\n'),
    });
  });

  it.each([
    ['site/config/site.yaml', 'site.yaml', 'title: Berlin: Mitte\n', 1],
    [
      'site/config/galleries.yaml',
      'galleries.yaml',
      'galleries:\n  - slug: a\n    title: Berlin: Mitte\n',
      3,
    ],
    [
      'site/content/posts/broken.md',
      'blog posts',
      '---\ndate: 2026-01-01\ntitle: Berlin: Mitte\n---\nText\n',
      3,
    ],
    [
      'site/content/pages/broken.md',
      'pages',
      '---\ntitle: Berlin: Mitte\n---\nText\n',
      2,
    ],
  ])('names file and line of a YAML error in %s', async (...args) => {
    const [path, label, content, line] = args;
    const dir = await site();
    await writeFile(resolve(dir, path), content);
    const { valid, lines } = await run(dir);
    expect(valid).toBe(false);
    expect(lines).toContainEqual({
      stream: 'error',
      text: [
        `  ✗ ${label}: ${path}, line ${String(line)}: Nested mappings are not allowed in compact mappings`,
        '    Put a text with a colon in double quotes: title: "Berlin: Mitte"',
      ].join('\n'),
    });
  });

  it.each([
    ['pages', 'pages/about.md'],
    ['pages', 'pages/index.md'],
    ['gallery texts', 'photos/index.md'],
    ['gallery texts', 'photos/test-gallery/index.md'],
  ])('fails %s for an unknown photo in %s', async (label, path) => {
    const dir = await site();
    const file = resolve(dir, 'site/content', path);
    await writeFile(
      file,
      '---\ntitle: Test\n---\n\n{{< photo "test-gallery/nope" >}}\n',
    );
    const { valid, lines } = await run(dir);
    expect(valid).toBe(false);
    expect(lines).toContainEqual({
      stream: 'error',
      text: `  ✗ ${label}: Error in site/content/${path}: Photo not found: "test-gallery/nope"`,
    });
  });

  it('stops with one error block when the config is broken', async () => {
    const dir = await site();
    await writeFile(resolve(dir, 'site/config/galleries.yaml'), 'galleries: [');
    const { valid, lines } = await run(dir);
    expect(valid).toBe(false);
    expect(lines.slice(-2)).toEqual([
      { stream: 'error', text: '' },
      {
        stream: 'error',
        text: '✗ Validation failed — config errors must be fixed first.',
      },
    ]);
  });
});
