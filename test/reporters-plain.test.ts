import { describe, expect, it } from 'vitest';
import { createPlainReporter } from '../src/reporters/plain.js';
import { formatPrunedImages } from '../src/image-prune.js';
import { exifSummaryLine } from '../src/exif.js';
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
  warnings: ['⚠ Tags "a" and "A" have the same URL'],
  exifWarnings: [],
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
      { stream: 'log', text: '' },
      { stream: 'log', text: 'ℹ No language set' },
      { stream: 'warn', text: '' },
      { stream: 'warn', text: '⚠ Warnings:' },
      { stream: 'warn', text: '' },
      { stream: 'warn', text: '⚠ Tags "a" and "A" have the same URL' },
      { stream: 'log', text: '' },
      { stream: 'log', text: '✓ Built 29 pages, 6 photos in 171ms' },
    ]);
  });

  describe('EXIF warnings', () => {
    const EXIF = {
      ...RESULT,
      warnings: [],
      notices: [],
      exifWarnings: [
        { filePath: '/home/me/site/content/photos/a.jpg', issues: ['no date'] },
        {
          filePath: '/home/me/site/content/photos/b.jpg',
          issues: ['no lens info'],
        },
      ],
    };

    it('sums them up in one line, without the Warnings header', async () => {
      const { lines, out } = sink();
      await createPlainReporter(out).finish(EXIF);
      expect(lines).toEqual([
        { stream: 'warn', text: '' },
        { stream: 'warn', text: exifSummaryLine(2) },
        { stream: 'log', text: '' },
        { stream: 'log', text: '✓ Built 29 pages, 6 photos in 171ms' },
      ]);
    });

    it('adds the summary line under the other warnings', async () => {
      const { lines, out } = sink();
      await createPlainReporter(out).finish({ ...EXIF, warnings: ['⚠ x'] });
      expect(lines.map((l) => l.text)).toEqual([
        '',
        '⚠ Warnings:',
        '',
        '⚠ x',
        exifSummaryLine(2),
        '',
        '✓ Built 29 pages, 6 photos in 171ms',
      ]);
    });

    it('lists every photo, relative to the project, with --with-warnings', async () => {
      const { lines, out } = sink();
      await createPlainReporter(out, {
        withWarnings: true,
        projectDir: '/home/me',
      }).finish(EXIF);
      const text = lines.map((l) => l.text).join('\n');
      expect(text).toContain('⚠ Warnings:');
      expect(text).toContain('  - site/content/photos/a.jpg (no date)');
      expect(text).toContain('  - site/content/photos/b.jpg (no lens info)');
      expect(text).not.toContain('/home/me');
      expect(text).not.toContain(exifSummaryLine(2));
    });
  });

  it('never prints two empty lines in a row', async () => {
    const { lines, out } = sink();
    const reporter = createPlainReporter(out);
    reporter.start(true);
    await reporter.finish({ ...RESULT, warnings: [] });
    expect(lines.map((l) => l.text)).toEqual([
      'Obscura — clean build…\n',
      'ℹ No language set',
      '',
      '✓ Built 29 pages, 6 photos in 171ms',
    ]);
  });

  it('prints immediate warnings on the warn stream', () => {
    const { lines, out } = sink();
    createPlainReporter(out).onEvent({
      type: 'warning',
      message: 'Warning: x',
    });
    expect(lines.map((l) => l.stream)).toEqual(['warn', 'warn', 'warn']);
    expect(lines.map((l) => l.text)).toEqual(['', 'Warning: x', '']);
  });

  it('sets immediate warnings apart with one empty line before and after', async () => {
    const { lines, out } = sink();
    const reporter = createPlainReporter(out);
    reporter.start(false);
    reporter.onEvent({ type: 'warning', message: '⚠ A\n  a' });
    reporter.onEvent({ type: 'warning', message: '⚠ B\n  b' });
    reporter.onEvent({ type: 'notice', message: 'Image cache: 6/6' });
    await reporter.finish({ ...RESULT, warnings: [], notices: [] });
    expect(lines.map((l) => l.text)).toEqual([
      'Obscura — building site…\n',
      '⚠ A\n  a',
      '',
      '⚠ B\n  b',
      '',
      'Image cache: 6/6',
      '',
      '✓ Built 29 pages, 6 photos in 171ms',
    ]);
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
