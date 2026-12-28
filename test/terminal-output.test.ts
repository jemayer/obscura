import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Writable } from 'node:stream';
import { printSuccess } from '../src/reporters/plain.js';
import { createTerminalOutput } from '../src/terminal/output.js';

// Errors are bold red, warnings bold yellow in a terminal, both plain everywhere else (obscura-rh3b)

const RED = '\u001b[1m\u001b[31m';
const YELLOW = '\u001b[1m\u001b[33m';
const GREEN = '\u001b[32m';
const END = '\u001b[39m\u001b[22m';

const PLAIN = [
  'built',
  '✓ done',
  '⚠ typo\n  fix it',
  '',
  '✗ Build failed\n  why',
];

/** What reaches the console when stderr is a terminal, or isn't. */
function printed(isTTY: boolean): string[] {
  const lines: string[] = [];
  const add = (line: string): void => {
    lines.push(line);
  };
  const stream = Object.assign(new Writable(), {
    isTTY,
    getColorDepth: () => (process.env['NO_COLOR'] ? 1 : 8),
  });
  const out = createTerminalOutput(
    { log: add, warn: add, error: add },
    stream,
    stream,
  );
  out.log('built');
  printSuccess(out, '✓ done');
  out.warn('⚠ typo\n  fix it');
  out.error('');
  out.error('✗ Build failed\n  why');
  return lines;
}

describe('createTerminalOutput', () => {
  beforeEach(() => {
    for (const name of ['FORCE_COLOR', 'NO_COLOR', 'NODE_DISABLE_COLORS']) {
      vi.stubEnv(name, undefined);
    }
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('colours whole errors and warnings, and nothing else', () => {
    expect(printed(true)).toEqual([
      'built',
      `${GREEN}✓ done\u001b[39m`,
      `${YELLOW}⚠ typo\n  fix it${END}`,
      '',
      `${RED}✗ Build failed\n  why${END}`,
    ]);
  });

  it('adds no colour codes when stderr is a file or a pipe', () => {
    expect(printed(false)).toEqual(PLAIN);
  });

  it('respects NO_COLOR', () => {
    vi.stubEnv('NO_COLOR', '1');
    expect(printed(true)).toEqual(PLAIN);
  });
});
