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
import { cp, mkdir, mkdtemp, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { build } from '../src/build.js';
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
  }> {
    const events: BuildEvent[] = [];
    const result = await build(siteDir, { onEvent: (e) => events.push(e) });
    return {
      events,
      photoCount: result.photoCount,
      prunedImages: result.prunedImages,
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
      type: 'notice',
      message: `Image cache: ${String(photoCount)}/${String(photoCount)} photos skipped (unchanged)`,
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
});
