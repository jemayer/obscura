import { describe, expect, it } from 'vitest';
import { createDevReporter } from '../src/reporters/dev.js';
import { exifSummaryMessage } from '../src/exif.js';
import { renderMessage } from '../src/messages.js';
import { portInUseMessage } from '../src/dev-server.js';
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

const COLLISION = 'Tags "a" and "A" have the same URL';

const RESULT: BuildResult = {
  success: true,
  messages: [{ kind: 'warning', text: COLLISION }],
  exifWarnings: [{ filePath: '/p/a.jpg', issues: ['no date'] }],
  pageCount: 29,
  photoCount: 6,
  durationMs: 171,
  prunedImages: [],
};

/** The printed output as the terminal shows it, one line per entry. */
const screen = (lines: readonly { text: string }[]): string[] =>
  lines.flatMap((l) => l.text.split('\n'));

const noDoubleEmpty = (rows: readonly string[]): boolean =>
  rows.every((row, i) => !(row === '' && rows[i - 1] === ''));

describe('dev reporter', () => {
  it('shows the end-of-build warnings of the first build, then its summary', () => {
    const { lines, out } = sink();
    const dev = createDevReporter(out);
    dev.start(false);
    dev.finish(RESULT, false);
    const text = lines.map((l) => l.text);
    expect(text).toContain(`⚠ ${COLLISION}`);
    expect(text).toContain(renderMessage(exifSummaryMessage(1)));
    expect(text.at(-1)).toBe('✓ Built 29 pages in 171ms\n');
    expect(noDoubleEmpty(screen(lines))).toBe(true);
  });

  it('shows the warnings of a rebuild, set apart, without double empty lines', () => {
    const { lines, out } = sink();
    const dev = createDevReporter(out);
    dev.start(false);
    dev.finish({ ...RESULT, messages: [], exifWarnings: [] }, false);
    dev.log('⦿ Serving at http://localhost:3000/');
    dev.log('  Watching for changes… (Ctrl+C to stop)\n');
    dev.changed('site/x.yaml');
    dev.finish({ ...RESULT, exifWarnings: [] }, true);
    const rows = screen(lines);
    const at = rows.indexOf(`⚠ ${COLLISION}`);
    expect(rows[at - 1]).toBe('');
    expect(rows[at + 1]).toBe('');
    expect(rows).toContain('↻ Change detected: site/x.yaml');
    expect(rows.at(-1)).toBe('✓ Rebuilt 29 pages in 171ms');
    expect(noDoubleEmpty(rows)).toBe(true);
  });

  it('reports a failed rebuild as an error', () => {
    const { lines, out } = sink();
    createDevReporter(out).fail(new Error('x'), true);
    expect(lines).toContainEqual({
      stream: 'error',
      text: '✗ Rebuild failed: x',
    });
  });

  it('reports a failed first build as an error', () => {
    const { lines, out } = sink();
    createDevReporter(out).fail(new Error('x'), false);
    expect(lines).toContainEqual({
      stream: 'error',
      text: '✗ Initial build failed: x',
    });
  });

  it('leaves an empty line between a failed first build and what follows', () => {
    const { lines, out } = sink();
    const dev = createDevReporter(out);
    dev.start(false);
    dev.fail(new Error('x'), false);
    dev.log('⦿ Serving at http://localhost:3000/');
    const rows = screen(lines);
    const at = rows.indexOf('⦿ Serving at http://localhost:3000/');
    expect(rows[at - 1]).toBe('');
    expect(rows[at - 2]).toBe('✗ Initial build failed: x');
  });

  it('starts with the message itself when nothing was printed before', () => {
    const { lines, out } = sink();
    createDevReporter(out).error(portInUseMessage(3000));
    expect(lines).toEqual([
      { stream: 'error', text: renderMessage(portInUseMessage(3000)) },
    ]);
  });
});
