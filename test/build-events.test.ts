import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { resolve, join } from 'node:path';
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { build } from '../src/build.js';
import { renderMessage, type Message } from '../src/messages.js';
import type { BuildEvent } from '../src/build-events.js';

const FIXTURE_DIR = resolve(import.meta.dirname, 'fixtures', 'site');
const THEME_SRC = resolve(import.meta.dirname, '..', 'themes', 'editorial');

describe('build events', () => {
  let siteDir: string;
  const photos = (...p: string[]): string =>
    resolve(siteDir, 'site', 'content', 'photos', ...p);

  async function collect(): Promise<{
    events: BuildEvent[];
    photoCount: number;
    prunedImages: readonly string[];
    messages: readonly Message[];
  }> {
    const events: BuildEvent[] = [];
    const result = await build(siteDir, { onEvent: (e) => events.push(e) });
    return {
      events,
      photoCount: result.photoCount,
      prunedImages: result.prunedImages,
      messages: result.messages,
    };
  }

  beforeAll(async () => {
    siteDir = await mkdtemp(join(tmpdir(), 'obscura-build-events-'));
    await cp(FIXTURE_DIR, siteDir, { recursive: true });
    await mkdir(resolve(siteDir, 'themes'), { recursive: true });
    await symlink(THEME_SRC, resolve(siteDir, 'themes', 'editorial'));
    await cp(
      photos('test-gallery', 'test-photo.jpg'),
      photos('test-gallery', 'extra.jpg'),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await rm(siteDir, { recursive: true, force: true });
  });

  it('emits stage-start/stage-end for every stage in pipeline order', async () => {
    const { events } = await collect();
    const starts = events.flatMap((e) =>
      e.type === 'stage-start' ? [e.stage] : [],
    );
    expect(starts).toEqual([
      'config',
      'validate',
      'sidecars',
      'galleries',
      'posts',
      'pages',
      'images',
      'assets',
      'prune',
      'render',
    ]);
    for (const stage of starts) {
      const start = events.findIndex(
        (e) => e.type === 'stage-start' && e.stage === stage,
      );
      const end = events.findIndex(
        (e) => e.type === 'stage-end' && e.stage === stage,
      );
      expect(end).toBeGreaterThan(start);
      const endEvent = events[end];
      expect(endEvent?.type === 'stage-end' && endEvent.durationMs >= 0).toBe(
        true,
      );
    }
  }, 60_000);

  it('emits one photo event per photo with index 1..total', async () => {
    const { events, photoCount } = await collect();
    const photoEvents = events.flatMap((e) => (e.type === 'photo' ? [e] : []));
    expect(photoEvents.map((e) => e.index)).toEqual(
      Array.from({ length: photoCount }, (_, i) => i + 1),
    );
    expect(photoEvents.every((e) => e.total === photoCount)).toBe(true);
  }, 60_000);

  it('emits the cache summary as a notice', async () => {
    const { events, photoCount } = await collect();
    expect(events).toContainEqual({
      type: 'message',
      message: {
        kind: 'status',
        text: `Image cache: ${String(photoCount)}/${String(photoCount)} photos skipped (unchanged)`,
      },
    });
  }, 60_000);

  it('emits pruned files', async () => {
    await rm(photos('test-gallery', 'extra.jpg'));
    await rm(photos('test-gallery', 'extra.yaml'));
    const { events, prunedImages } = await collect();
    const pruned = events.flatMap((e) => (e.type === 'pruned' ? [e] : []));
    expect(pruned).toHaveLength(1);
    expect(pruned[0]?.files).toEqual(prunedImages);
    expect(prunedImages.length).toBeGreaterThan(0);
  }, 60_000);

  it('emits a warning for an unreadable allow_config_edits', async () => {
    const path = resolve(siteDir, 'site', 'config', 'site.yaml');
    const original = await readFile(path, 'utf8');
    await writeFile(path, `${original}\nallow_config_edits: "false"\n`);
    try {
      const { events } = await collect();
      const texts = events.flatMap((e) =>
        e.type === 'message' ? [e.message.text] : [],
      );
      expect(texts).toContain(
        'site/config/site.yaml: allow_config_edits "false" counts as false.',
      );
    } finally {
      await writeFile(path, original);
    }
  });

  it('emits a warning for a post file name that makes an awkward URL', async () => {
    const path = resolve(siteDir, 'site', 'content', 'posts', 'Mein Post.md');
    await writeFile(path, '---\ntitle: T\ndate: 2026-01-01\n---\n');
    try {
      const { events } = await collect();
      const texts = events.flatMap((e) =>
        e.type === 'message' ? [e.message.text] : [],
      );
      expect(texts).toContain(
        '1 file name makes an awkward or broken web address:',
      );
    } finally {
      await rm(path);
    }
  });

  it('warns about settings without effect (obscura-06x4, obscura-vurt)', async () => {
    const path = resolve(siteDir, 'site', 'config', 'site.yaml');
    const before = await readFile(path, 'utf-8');
    await writeFile(
      path,
      `${before}\nrecent_shot_count: 5\nhero_image: test-gallery/nope\nnavigation:\n  - label: Pics\n    url: photografy\n`,
    );
    try {
      const { events, messages } = await collect();
      const texts = events.flatMap((e) =>
        e.type === 'message' ? [e.message.text] : [],
      );
      expect(texts).toContain(
        'site/config/site.yaml: unknown setting "recent_shot_count" has no effect.',
      );
      expect(texts).toContain(
        'site/config/site.yaml: menu entry "Pics" links to "photografy", which is neither a section nor a page.',
      );
      expect(messages).toContainEqual({
        kind: 'warning',
        text: 'site/config/site.yaml: hero_image can\'t be used. Photo not found: "test-gallery/nope"',
        details: [
          'The homepage shows a photo Obscura picks until you correct it.',
        ],
      });
    } finally {
      await writeFile(path, before);
    }
  });

  it('does not write to the console', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    await cp(
      photos('test-gallery', 'test-photo.jpg'),
      photos('test-gallery', 'gone.jpg'),
    );
    await collect(); // cache miss for gone.jpg
    await rm(photos('test-gallery', 'gone.jpg'));
    await rm(photos('test-gallery', 'gone.yaml'));
    await collect(); // cache hits + pruned images
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  }, 60_000);

  it('warns about the old sidecar of a renamed photo and still builds', async () => {
    await cp(
      photos('test-gallery', 'test-photo.jpg'),
      photos('test-gallery', 'renamed.jpg'),
    );
    await writeFile(photos('test-gallery', 'before.yaml'), 'title: Bridge\n');
    try {
      const { events } = await collect();
      const warnings = events.flatMap((e) =>
        e.type === 'message' && e.message.text.includes('no photo')
          ? [e.message]
          : [],
      );
      expect(warnings).toHaveLength(1);
      expect(warnings[0]?.details).toContain('- before.yaml');
      expect(warnings[0]?.details).not.toContain('- renamed.yaml');
    } finally {
      for (const file of ['renamed.jpg', 'renamed.yaml', 'before.yaml']) {
        await rm(photos('test-gallery', file), { force: true });
      }
    }
  }, 60_000);

  it('builds a gallery that has only sidecars, with a warning', async () => {
    const aside = await mkdtemp(join(tmpdir(), 'obscura-aside-'));
    const photo = photos('post-assets', 'post-asset-01.jpg');
    await rename(photo, join(aside, 'photo.jpg'));
    try {
      const { events } = await collect();
      const texts = events.flatMap((e) =>
        e.type === 'message' ? [e.message.text] : [],
      );
      expect(texts).toContain(
        'site/content/photos/post-assets/ has 1 sidecar but no photos.',
      );
    } finally {
      await rename(join(aside, 'photo.jpg'), photo);
      await rm(aside, { recursive: true, force: true });
    }
  }, 60_000);

  describe('gallery folder warnings', () => {
    const isFolderWarning = (e: BuildEvent): boolean =>
      e.type === 'message' &&
      /gallery configuration|differ in case|has no folder/.test(
        renderMessage(e.message),
      );

    it('emits none when folders and galleries.yaml match', async () => {
      const { events } = await collect();
      expect(events.filter(isFolderWarning)).toEqual([]);
    }, 60_000);

    it('emits a warning for a photo folder without a gallery entry', async () => {
      await mkdir(photos('stray'));
      await cp(
        photos('test-gallery', 'test-photo.jpg'),
        photos('stray', 'test-photo.jpg'),
      );
      try {
        const { events } = await collect();
        expect(events).toContainEqual({
          type: 'message',
          message: {
            kind: 'warning',
            text: 'Folder site/content/photos/stray/ has 1 photo but no gallery configuration.',
            details: [
              'Add an entry to site/config/galleries.yaml (slug: stray) for the gallery to build.',
            ],
          },
        });
      } finally {
        await rm(photos('stray'), { recursive: true, force: true });
      }
    }, 60_000);

    it('emits no folder warning for post-assets when galleries.yaml has no galleries', async () => {
      // A galleries.yaml without a galleries list falls back to the built-in
      // post-assets entry. Moved aside, then back: post-assets' folder, and
      // the post, whose shortcode points to the now unconfigured test-gallery.
      const config = resolve(siteDir, 'site', 'config', 'galleries.yaml');
      const original = await readFile(config, 'utf8');
      const aside = await mkdtemp(join(tmpdir(), 'obscura-aside-'));
      const moves: [string, string][] = [
        [photos('post-assets'), join(aside, 'p')],
        [
          resolve(siteDir, 'site', 'content', 'posts', 'hello-world.md'),
          join(aside, 'h'),
        ],
      ];
      await writeFile(config, '# no galleries yet\n');
      for (const [from, to] of moves) await rename(from, to);
      try {
        const { events } = await collect();
        expect(
          events.filter(
            (e) =>
              e.type === 'message' &&
              renderMessage(e.message).includes('has no folder'),
          ),
        ).toEqual([]);
      } finally {
        for (const [from, to] of moves) await rename(to, from);
        await writeFile(config, original);
        await rm(aside, { recursive: true, force: true });
      }
    }, 60_000);
  });
});
