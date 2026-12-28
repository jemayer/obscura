import { styleText } from 'node:util';
import type { TextOutput } from '../reporters/plain.js';

/**
 * The console, with errors in bold red, warnings in bold yellow and the last
 * line of a success in green. Every command prints through it, so they look
 * the same everywhere. styleText leaves the text as it is when the stream
 * isn't a terminal (files, pipes, CI) and with NO_COLOR.
 */
export function createTerminalOutput(
  target: TextOutput = console,
  stderr: NodeJS.WritableStream = process.stderr,
  stdout: NodeJS.WritableStream = process.stdout,
): TextOutput {
  const styled = (color: 'red' | 'yellow', line: string): string =>
    line === '' ? line : styleText(['bold', color], line, { stream: stderr });
  return {
    log: (line) => {
      target.log(line);
    },
    success: (line) => {
      target.log(styleText('green', line, { stream: stdout }));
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
