import { describe, expect, it } from 'vitest';
import { createPlainReporter, failureMessage } from '../src/reporters/plain.js';
import { prunedImagesMessage } from '../src/image-prune.js';
import { exifSummaryMessage } from '../src/exif.js';
import { renderMessage } from '../src/messages.js';
import { UnreadableSidecarsError } from '../src/metadata.js';
import { parseYamlFile } from '../src/yaml-errors.js';
import type { BuildResult } from '../src/build.js';
import type { BuildEvent } from '../src/build-events.js';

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
  messages: [
    { kind: 'notice', text: 'No language set' },
    { kind: 'warning', text: 'Tags "a" and "A" have the same URL' },
  ],
  exifWarnings: [],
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
      type: 'message',
      message: {
        kind: 'status',
        text: 'Image cache: 6/6 photos skipped (unchanged)',
      },
    });
    reporter.onEvent({ type: 'pruned', files });
    await reporter.finish(RESULT);
    expect(lines).toEqual([
      { stream: 'log', text: 'Obscura — building site…\n' },
      { stream: 'log', text: '→ Image cache: 6/6 photos skipped (unchanged)' },
      { stream: 'log', text: renderMessage(prunedImagesMessage(files)!) },
      { stream: 'log', text: '' },
      { stream: 'log', text: 'ℹ No language set' },
      { stream: 'warn', text: '' },
      { stream: 'warn', text: '⚠ Tags "a" and "A" have the same URL' },
      { stream: 'warn', text: '' },
      { stream: 'log', text: '✓ Built 29 pages, 6 photos in 171ms' },
    ]);
  });

  describe('EXIF warnings', () => {
    const EXIF = {
      ...RESULT,
      messages: [],
      exifWarnings: [
        { filePath: '/home/me/site/content/photos/a.jpg', issues: ['no date'] },
        {
          filePath: '/home/me/site/content/photos/b.jpg',
          issues: ['no lens info'],
        },
      ],
    };

    it('sums them up in one line', async () => {
      const { lines, out } = sink();
      await createPlainReporter(out).finish(EXIF);
      expect(lines).toEqual([
        { stream: 'warn', text: '' },
        { stream: 'warn', text: renderMessage(exifSummaryMessage(2)) },
        { stream: 'warn', text: '' },
        { stream: 'log', text: '✓ Built 29 pages, 6 photos in 171ms' },
      ]);
    });

    it('adds the summary line under the other warnings, one empty line apart', async () => {
      const { lines, out } = sink();
      await createPlainReporter(out).finish({
        ...EXIF,
        messages: [
          { kind: 'warning', text: 'x' },
          { kind: 'warning', text: 'y' },
        ],
      });
      expect(lines.map((l) => l.text)).toEqual([
        '',
        '⚠ x',
        '',
        '⚠ y',
        '',
        renderMessage(exifSummaryMessage(2)),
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
      expect(text).not.toContain('Warnings:');
      expect(text).toContain('  - site/content/photos/a.jpg (no date)');
      expect(text).toContain('  - site/content/photos/b.jpg (no lens info)');
      expect(text).not.toContain('/home/me');
      expect(text).not.toContain(renderMessage(exifSummaryMessage(2)));
    });
  });

  it('never prints two empty lines in a row', async () => {
    const { lines, out } = sink();
    const reporter = createPlainReporter(out);
    reporter.start(true);
    await reporter.finish({
      ...RESULT,
      messages: [{ kind: 'notice', text: 'No language set' }],
    });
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
      type: 'message',
      message: { kind: 'warning', text: 'x' },
    });
    expect(lines.map((l) => l.stream)).toEqual(['warn', 'warn', 'warn']);
    expect(lines.map((l) => l.text)).toEqual(['', '⚠ x', '']);
  });

  it('sets immediate warnings apart with one empty line before and after', async () => {
    const { lines, out } = sink();
    const reporter = createPlainReporter(out);
    reporter.start(false);
    const warn = (text: string, detail: string): BuildEvent => ({
      type: 'message',
      message: { kind: 'warning', text, details: [detail] },
    });
    reporter.onEvent(warn('A', 'a'));
    reporter.onEvent(warn('B', 'b'));
    reporter.onEvent({
      type: 'message',
      message: { kind: 'status', text: 'Image cache: 6/6' },
    });
    await reporter.finish({ ...RESULT, messages: [] });
    expect(lines.map((l) => l.text)).toEqual([
      'Obscura — building site…\n',
      '⚠ A\n  a',
      '',
      '⚠ B\n  b',
      '',
      '→ Image cache: 6/6',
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
      { stream: 'error', text: '' },
      { stream: 'error', text: '✗ Build failed: a\n  Caused by: b' },
    ]);
  });

  it('says so when something other than an Error was thrown', async () => {
    const { lines, out } = sink();
    await createPlainReporter(out).fail('boom');
    expect(lines).toEqual([
      { stream: 'error', text: '' },
      { stream: 'error', text: '✗ Build failed with an unknown error' },
    ]);
  });
});

describe('failureMessage', () => {
  it('lists each unreadable sidecar on its own line', () => {
    const error = new UnreadableSidecarsError([
      { path: 'a.yaml', line: 3, reason: 'Bad' },
      { path: 'b.yaml', reason: 'Worse' },
    ]);
    expect(renderMessage(failureMessage(error))).toBe(
      "✗ Build failed: 2 sidecars can't be read.\n  a.yaml, line 3: Bad\n  b.yaml: Worse",
    );
  });

  it('hints at double quotes only for a colon', () => {
    const shown = (yaml: string): string => {
      try {
        parseYamlFile(yaml, 'site/config/site.yaml');
      } catch (error: unknown) {
        return renderMessage(failureMessage(error));
      }
      return 'no error';
    };
    expect(shown('title: Berlin: Mitte')).toBe(
      '✗ Build failed: site/config/site.yaml, line 1: Nested mappings are not allowed in compact mappings\n' +
        '  Put a text with a colon in double quotes: title: "Berlin: Mitte"',
    );
    expect(shown('a: 1\na: 2')).toBe(
      '✗ Build failed: site/config/site.yaml, line 2: Map keys must be unique',
    );
    // No position from the parser: the file alone
    expect(shown('title: *x')).toBe(
      '✗ Build failed: site/config/site.yaml: Unresolved alias (the anchor must be set before the alias): x',
    );
  });

  // fetch() fails with a cause that has no message, only a code
  it('names the code of a cause without a message', () => {
    const cause = Object.assign(new AggregateError([], ''), {
      code: 'ECONNREFUSED',
    });
    expect(
      renderMessage(
        failureMessage(new Error('fetch failed', { cause }), 'Recovery failed'),
      ),
    ).toBe('✗ Recovery failed: fetch failed\n  Caused by: ECONNREFUSED');
  });

  it('leaves out a cause that has neither message nor code', () => {
    const error = new Error('fetch failed', { cause: new Error('') });
    expect(renderMessage(failureMessage(error))).toBe(
      '✗ Build failed: fetch failed',
    );
  });
});
