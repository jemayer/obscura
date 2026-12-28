import type { BuildEventSink } from '../build-events.js';
import type { BuildResult } from '../build.js';
import { terminalOutput } from '../terminal/output.js';
import { prunedImagesMessage } from '../image-prune.js';
import { MessageLayout, projectPaths, type Message } from '../messages.js';
import {
  failureMessage,
  printLines,
  printSuccess,
  resultMessages,
  type TextOutput,
  type WarningOptions,
} from './plain.js';

/** What `npm run dev` prints, through the same messages and layout as a build. */
export interface DevReporter {
  readonly onEvent: BuildEventSink;
  /** The header of the first build. */
  readonly start: (clean: boolean) => void;
  /** A watched file changed: a rebuild follows. */
  readonly changed: (path: string) => void;
  /** The build's messages, then its summary line. */
  readonly finish: (result: BuildResult, rebuild: boolean) => void;
  readonly fail: (error: unknown, rebuild: boolean) => void;
  /** An error outside a build (config, port). */
  readonly error: (message: Message) => void;
  /** Any other line (serving at, watching). */
  readonly log: (line: string) => void;
}

export function createDevReporter(
  out: TextOutput = terminalOutput,
  options: WarningOptions = {},
): DevReporter {
  // One layout for the whole session, so rebuilds never stack empty lines.
  // It starts as after an empty line: npm run already printed one.
  const layout = new MessageLayout(true);
  const log = (line: string): void => {
    out.log(line);
    layout.other(line);
  };
  const show = (message: Message): void => {
    printLines(out, layout.lines(message));
  };
  return {
    onEvent: (event) => {
      if (event.type === 'message') show(event.message);
      if (event.type === 'pruned') {
        const pruned = prunedImagesMessage(event.files);
        if (pruned) show(pruned);
      }
    },
    start: (clean) => {
      log(
        clean
          ? 'Obscura dev — clean initial build…\n'
          : 'Obscura dev — initial build…\n',
      );
    },
    changed: (path) => {
      printLines(out, layout.gap());
      log(`↻ Change detected: ${projectPaths(path, options.projectDir)}`);
    },
    finish: (result, rebuild) => {
      for (const message of resultMessages(result, options)) show(message);
      printLines(out, layout.gap());
      const pages = String(result.pageCount);
      const ms = String(result.durationMs);
      const line = rebuild
        ? `✓ Rebuilt ${pages} pages in ${ms}ms`
        : `✓ Built ${pages} pages in ${ms}ms\n`;
      printSuccess(out, line);
      layout.other(line);
    },
    fail: (error, rebuild) => {
      show(
        failureMessage(
          error,
          rebuild ? 'Rebuild failed' : 'Initial build failed',
          options.projectDir,
        ),
      );
      // Unlike a build, dev goes on after an error: set it apart
      printLines(out, layout.gap('error'));
    },
    error: show,
    log,
  };
}
