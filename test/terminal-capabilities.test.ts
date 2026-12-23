import { describe, expect, it } from 'vitest';
import { EventEmitter } from 'node:events';
import {
  detectPreview,
  detectUiMode,
  showsLiveProgress,
  parseCellSizeReply,
  queryCellRatio,
  type CellQueryInput,
  type CellQueryOutput,
  type TerminalInfo,
} from '../src/terminal/capabilities.js';

function term(
  env: Record<string, string> = {},
  overrides: Partial<TerminalInfo> = {},
): TerminalInfo {
  return { isTTY: true, columns: 120, rows: 40, env, ...overrides };
}

describe('detectUiMode', () => {
  it.each([
    ['not a terminal', term({}, { isTTY: false }), false, 'none'],
    ['--plain', term(), true, 'plain'],
    ['TERM=dumb', term({ TERM: 'dumb' }), false, 'plain'],
    ['79 columns', term({}, { columns: 79 }), false, 'plain'],
    ['23 rows', term({}, { rows: 23 }), false, 'plain'],
    ['80×24', term({}, { columns: 80, rows: 24 }), false, 'full'],
  ] as const)('%s → %s', (_name, info, plain, expected) => {
    expect(detectUiMode(info, plain)).toBe(expected);
  });
});

describe('detectPreview', () => {
  it.each([
    [{ NO_COLOR: '1', TERM_PROGRAM: 'ghostty' }, 'none'],
    [{ TERM: 'dumb' }, 'none'],
    [{ TERM_PROGRAM: 'ghostty' }, 'kitty'],
    [{ TERM: 'xterm-ghostty' }, 'kitty'],
    [{ TERM: 'xterm-kitty' }, 'kitty'],
    [{ TERM_PROGRAM: 'iTerm.app' }, 'iterm'],
    [{ TERM_PROGRAM: 'WezTerm' }, 'iterm'],
    [{ COLORTERM: 'truecolor' }, 'truecolor'],
    [{ COLORTERM: '24bit' }, 'truecolor'],
    [{ TERM: 'xterm-256color' }, '256'],
  ] as const)('%o → %s', (env, expected) => {
    expect(detectPreview(term(env))).toBe(expected);
  });

  it('lets an override win', () => {
    expect(detectPreview(term({ TERM_PROGRAM: 'ghostty' }), '256')).toBe('256');
  });

  it('shows nothing when not a terminal, override or not', () => {
    expect(detectPreview(term({}, { isTTY: false }), 'kitty')).toBe('none');
  });
});

describe('parseCellSizeReply', () => {
  it('reads height and width in pixels', () => {
    expect(parseCellSizeReply('\x1b[6;20;10t')).toEqual({
      height: 20,
      width: 10,
    });
  });

  it('ignores anything else', () => {
    expect(parseCellSizeReply('\x1b[?62;4c')).toBeUndefined();
    expect(parseCellSizeReply('\x1b[6;0;10t')).toBeUndefined();
  });
});

class FakeInput extends EventEmitter implements CellQueryInput {
  isRaw = false;
  readonly isTTY = true;
  rawModes: boolean[] = [];
  setRawMode(mode: boolean): this {
    this.isRaw = mode;
    this.rawModes.push(mode);
    return this;
  }
  resume(): this {
    return this;
  }
  pause(): this {
    return this;
  }
}

function fakeOutput(onWrite: (data: string) => void): CellQueryOutput {
  return {
    write: (data: string) => {
      onWrite(data);
      return true;
    },
  };
}

describe('queryCellRatio', () => {
  it('returns height ÷ width from the reply', async () => {
    const input = new FakeInput();
    const output = fakeOutput((data) => {
      expect(data).toBe('\x1b[16t');
      setImmediate(() => input.emit('data', Buffer.from('\x1b[6;21;10t')));
    });
    expect(await queryCellRatio(input, output)).toBeCloseTo(2.1);
    expect(input.isRaw).toBe(false);
  });

  it('falls back to 2 without a reply', async () => {
    const input = new FakeInput();
    expect(
      await queryCellRatio(
        input,
        fakeOutput(() => undefined),
        20,
      ),
    ).toBe(2);
    expect(input.listenerCount('data')).toBe(0);
    expect(input.isRaw).toBe(false);
  });
});

describe('showsLiveProgress', () => {
  it('only on an interactive terminal outside CI that can move the cursor', () => {
    expect(showsLiveProgress(term())).toBe(true);
    expect(showsLiveProgress(term({}, { isTTY: false }))).toBe(false);
    expect(showsLiveProgress(term({ CI: 'true' }))).toBe(false);
    expect(showsLiveProgress(term({ TERM: 'dumb' }))).toBe(false);
  });
});
