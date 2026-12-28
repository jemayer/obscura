import { styleText } from 'node:util';
import type { TextOutput } from '../reporters/plain.js';

/**
 * The console, with errors in bold red and warnings in bold yellow. Every
 * command prints through it, so they look the same everywhere. styleText leaves the text as it is when
 * stderr isn't a terminal (files, pipes, CI) and with NO_COLOR.
 */
export function createTerminalOutput(
  target: TextOutput = console,
  stderr: NodeJS.WritableStream = process.stderr,
): TextOutput {
  const styled = (color: 'red' | 'yellow', line: string): string =>
    line === '' ? line : styleText(['bold', color], line, { stream: stderr });
  return {
    log: (line) => {
      target.log(line);
    },
    warn: (line) => {
      target.warn(styled('yellow', line));
    },
    error: (line) => {
      target.error(styled('red', line));
    },
  };
}

export const terminalOutput: TextOutput = createTerminalOutput();
