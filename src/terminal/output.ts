import { styleText } from 'node:util';
import type { TextOutput } from '../reporters/plain.js';

/**
 * The console, with errors in bold red. Every command prints through it, so
 * errors look the same everywhere. styleText leaves the text as it is when
 * stderr isn't a terminal (files, pipes, CI) and with NO_COLOR.
 */
export function createTerminalOutput(
  target: TextOutput = console,
  stderr: NodeJS.WritableStream = process.stderr,
): TextOutput {
  return {
    log: (line) => {
      target.log(line);
    },
    warn: (line) => {
      target.warn(line);
    },
    error: (line) => {
      target.error(
        line === ''
          ? line
          : styleText(['bold', 'red'], line, { stream: stderr }),
      );
    },
  };
}

export const terminalOutput: TextOutput = createTerminalOutput();
