import type { BuildReporter } from '../build-events.js';
import type { BuildResult } from '../build.js';
import { terminalOutput } from '../terminal/output.js';
import { prunedImagesMessage } from '../image-prune.js';
import { exifListMessage, exifSummaryMessage } from '../exif.js';
import {
  ErrorWithDetails,
  MessageLayout,
  errorText,
  projectPaths,
  type LayoutLine,
  type Message,
  type MessageKind,
} from '../messages.js';

/** The last line of every successful build. */
export function summaryLine(result: BuildResult): string {
  return `✓ Built ${String(result.pageCount)} pages, ${String(result.photoCount)} photos in ${String(result.durationMs)}ms`;
}

export interface WarningOptions {
  /** List every photo with incomplete EXIF data (`--with-warnings`). */
  readonly withWarnings?: boolean;
  /** Paths are shown relative to it. */
  readonly projectDir?: string;
}

/**
 * The messages shown once a build is done: notices, the other warnings, then
 * the EXIF findings as a two-line summary, or as the whole list.
 */
export function resultMessages(
  result: BuildResult,
  options: WarningOptions = {},
): readonly Message[] {
  const exif = result.exifWarnings;
  if (exif.length === 0) return result.messages;
  const list =
    options.withWarnings === true
      ? exifListMessage(exif, options.projectDir)
      : undefined;
  return [...result.messages, list ?? exifSummaryMessage(exif.length)];
}

export interface TextOutput {
  log(line: string): void;
  /** The line that says a command succeeded; without it, log is used. */
  success?(line: string): void;
  warn(line: string): void;
  error(line: string): void;
}

/** The last line of a command that went well. */
export function printSuccess(out: TextOutput, line: string): void {
  if (out.success) out.success(line);
  else out.log(line);
}

/** Warnings and errors go to their own streams, everything else to log. */
export function printLines(
  out: TextOutput,
  lines: readonly LayoutLine[],
): void {
  const stream: Record<MessageKind, (line: string) => void> = {
    warning: (line) => {
      out.warn(line);
    },
    error: (line) => {
      out.error(line);
    },
    notice: (line) => {
      out.log(line);
    },
    status: (line) => {
      out.log(line);
    },
  };
  for (const line of lines) stream[line.kind](line.text);
}

/**
 * The error message for a failed build: the reason, and what caused it. All
 * paths are shown from the project folder.
 */
export function failureMessage(
  error: unknown,
  text = 'Build failed',
  projectDir?: string,
): Message {
  if (!(error instanceof Error)) {
    return { kind: 'error', text: `${text} with an unknown error` };
  }
  const reason = `${text}: ${errorText(error, projectDir)}`;
  if (error instanceof ErrorWithDetails) {
    return {
      kind: 'error',
      text: reason,
      details: error.details.map((d) => projectPaths(d, projectDir)),
    };
  }
  // A cause may carry only a code (fetch: ECONNREFUSED), or nothing at all
  const cause =
    error.cause instanceof Error
      ? errorText(error.cause, projectDir) ||
        ('code' in error.cause && typeof error.cause.code === 'string'
          ? error.cause.code
          : '')
      : '';
  return {
    kind: 'error',
    text: reason,
    ...(cause === '' ? {} : { details: [`Caused by: ${cause}`] }),
  };
}

/**
 * Plain text reporter: the build output Obscura has always printed, line for
 * line. Used when stdout is not a terminal (CI, pipes) and by `sidecar`.
 */
export function createPlainReporter(
  out: TextOutput = terminalOutput,
  options: WarningOptions = {},
): BuildReporter {
  const layout = new MessageLayout();
  const log = (line: string): void => {
    out.log(line);
    layout.other(line);
  };
  const show = (message: Message): void => {
    printLines(out, layout.lines(message));
  };
  return {
    start: (clean) => {
      log(clean ? 'Obscura — clean build…\n' : 'Obscura — building site…\n');
    },
    onEvent: (event) => {
      switch (event.type) {
        case 'message':
          show(event.message);
          break;
        case 'pruned': {
          const pruned = prunedImagesMessage(event.files);
          if (pruned) show(pruned);
          break;
        }
        default:
          break;
      }
    },
    finish: (result) => {
      for (const message of resultMessages(result, options)) show(message);
      printLines(out, layout.gap());
      printSuccess(out, summaryLine(result));
    },
    fail: (error) => {
      show(failureMessage(error, undefined, options.projectDir));
    },
  };
}
