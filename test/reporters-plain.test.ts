import { describe, expect, it } from 'vitest';
import { createPlainReporter } from '../src/reporters/plain.js';
import { formatPrunedImages } from '../src/image-prune.js';
import type { BuildResult } from '../src/build.js';

function sink(): {
  lines: { stream: 'log' | 'warn' | 'error'; text: string }[];
  out: {
    log(s: string): void;
    warn(s: string): void;
    error(s: string): void;
  };
} {
  const lines: { stream: 'log' | 'warn' | 'error'; text: string }[] = [];
  return {
    lines,
    out: {
      log: (text) => lines.push({ stream: 'log', text }),
      warn: (text) => lines.push({ stream: 'warn', text }),
      error: (text) => lines.push({ stream: 'error', text }),
    },
  };
}

const RESULT: BuildResult = {
  success: true,
  warnings: ['⚠ Missing EXIF'],
  notices: ['No language set'],
  pageCount: 29,
  photoCount: 6,
  durationMs: 171,
  prunedImages: [],
};

describe('plain build reporter', () => {
  it("prints today's lines in order", async () => {
    const { lines, out } = sink();
    const reporter = createPlainReporter(out);
    const files = [
      'assets/images/g/a-100w.webp',
      'assets/images/g/a-thumb.webp',
    ];
    reporter.start(false);
    reporter.onEvent({ type: 'stage-start', stage: 'images' });
    reporter.onEvent({
      type: 'photo',
      index: 1,
      total: 6,
      slug: 'g/a',
      fromCache: true,
    });
    reporter.onEvent({
      type: 'notice',
      message: 'Image cache: 6/6 photos skipped (unchanged)',
    });
    reporter.onEvent({ type: 'pruned', files });
    await reporter.finish(RESULT);
    expect(lines).toEqual([
      { stream: 'log', text: 'Obscura — building site…\n' },
      { stream: 'log', text: 'Image cache: 6/6 photos skipped (unchanged)' },
      ...formatPrunedImages(files).map((text) => ({ stream: 'log', text })),
      { stream: 'log', text: 'ℹ No language set' },
      { stream: 'warn', text: '\n⚠ Warnings:\n' },
      { stream: 'warn', text: '⚠ Missing EXIF' },
      { stream: 'warn', text: '' },
      { stream: 'log', text: '✓ Built 29 pages, 6 photos in 171ms' },
    ]);
  });

  it('prints immediate warnings on the warn stream', () => {
    const { lines, out } = sink();
    createPlainReporter(out).onEvent({
      type: 'warning',
      message: 'Warning: x',
    });
    expect(lines).toEqual([{ stream: 'warn', text: 'Warning: x' }]);
  });

  it('uses the clean header for a clean build', () => {
    const { lines, out } = sink();
    createPlainReporter(out).start(true);
    expect(lines).toEqual([
      { stream: 'log', text: 'Obscura — clean build…\n' },
    ]);
  });

  it('prints the error and its cause on failure', async () => {
    const { lines, out } = sink();
    await createPlainReporter(out).fail(
      new Error('a', { cause: new Error('b') }),
    );
    expect(lines).toEqual([
      { stream: 'error', text: '\n✗ Build failed: a' },
      { stream: 'error', text: '  Caused by: b' },
    ]);
  });
});
