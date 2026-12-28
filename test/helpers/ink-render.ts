import { EventEmitter } from 'node:events';
import { render as inkRender, type Instance } from 'ink';
import type { ReactElement } from 'react';

/** A terminal of a given size that records frames and can be resized. */
class SizedStdout extends EventEmitter {
  columns: number;
  rows: number;
  readonly isTTY = true;
  frames: string[] = [];
  constructor(columns: number, rows: number) {
    super();
    this.columns = columns;
    this.rows = rows;
  }
  write = (frame: string, done?: () => void): boolean => {
    this.frames.push(frame);
    done?.(); // Ink waits for this before it settles waitUntilExit
    return true;
  };
  lastFrame = (): string => this.frames.at(-1) ?? '';
}

class FakeStdin extends EventEmitter {
  readonly isTTY = true;
  private data: string | null = null;
  /** Frames the app has written so far; see `press` in tui-keys.ts. */
  framesWritten: () => number = () => 0;
  write = (data: string): void => {
    this.data = data;
    this.emit('readable');
    this.emit('data', data);
  };
  read = (): string | null => {
    const { data } = this;
    this.data = null;
    return data;
  };
  setEncoding(): void {}
  setRawMode(): void {}
  resume(): void {}
  pause(): void {}
  ref(): void {}
  unref(): void {}
}

export interface SizedRender {
  readonly stdin: { write(data: string): void; framesWritten(): number };
  readonly lastFrame: () => string;
  readonly resize: (columns: number, rows: number) => void;
  readonly instance: Instance;
}

/**
 * Like ink-testing-library's `render`, but with a terminal size that tests
 * choose and can change (emitting `resize`).
 */
export function renderSized(
  tree: ReactElement,
  columns = 120,
  rows = 40,
): SizedRender {
  const stdout = new SizedStdout(columns, rows);
  const stdin = new FakeStdin();
  stdin.framesWritten = () => stdout.frames.length;
  const instance = inkRender(tree, {
    stdout: stdout as unknown as NodeJS.WriteStream,
    stderr: new SizedStdout(columns, rows) as unknown as NodeJS.WriteStream,
    stdin: stdin as unknown as NodeJS.ReadStream,
    debug: true,
    exitOnCtrlC: false,
    patchConsole: false,
  });
  return {
    stdin,
    lastFrame: stdout.lastFrame,
    resize: (c, r) => {
      stdout.columns = c;
      stdout.rows = r;
      stdout.emit('resize');
    },
    instance,
  };
}
