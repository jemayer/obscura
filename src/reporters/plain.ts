import type { BuildReporter } from '../build-events.js';
import type { BuildResult } from '../build.js';
import { formatPrunedImages } from '../image-prune.js';
import { exifSummaryLine, formatExifWarnings } from '../exif.js';

/** The last line of every successful build. */
export function summaryLine(result: BuildResult): string {
  return `✓ Built ${String(result.pageCount)} pages, ${String(result.photoCount)} photos in ${String(result.durationMs)}ms`;
}

export interface WarningOptions {
  /** List every photo with incomplete EXIF data (`--with-warnings`). */
  readonly withWarnings?: boolean;
  /** Paths in the list are shown relative to it. */
  readonly projectDir?: string;
}

/**
 * The warnings shown once a build is done: the other warnings in full, then
 * the EXIF findings as one summary line, or as the whole list.
 */
export function warningLines(
  result: BuildResult,
  options: WarningOptions = {},
): readonly string[] {
  const exif = result.exifWarnings;
  if (exif.length === 0) return result.warnings;
  return [
    ...result.warnings,
    options.withWarnings === true
      ? formatExifWarnings(exif, options.projectDir)
      : exifSummaryLine(exif.length),
  ];
}

export interface TextOutput {
  log(line: string): void;
  warn(line: string): void;
  error(line: string): void;
}

/**
 * Plain text reporter: the build output Obscura has always printed, line for
 * line. Used when stdout is not a terminal (CI, pipes) and by `dev`.
 */
export function createPlainReporter(
  out: TextOutput = console,
  options: WarningOptions = {},
): BuildReporter {
  // Blocks are set apart by one empty line, never two: the header already
  // ends with one
  let afterBlank = false;
  const log = (line: string): void => {
    out.log(line);
    afterBlank = line === '' || line.endsWith('\n');
  };
  const warn = (line: string): void => {
    out.warn(line);
    afterBlank = line === '' || line.endsWith('\n');
  };
  return {
    start: (clean) => {
      log(clean ? 'Obscura — clean build…\n' : 'Obscura — building site…\n');
    },
    onEvent: (event) => {
      switch (event.type) {
        case 'notice':
          log(event.message);
          break;
        case 'warning':
          // Set apart by one empty line before and after, as a block
          if (!afterBlank) warn('');
          warn(event.message);
          warn('');
          break;
        case 'pruned':
          for (const line of formatPrunedImages(event.files)) log(line);
          break;
        default:
          break;
      }
    },
    finish: (result) => {
      if (result.notices.length > 0) {
        if (!afterBlank) log('');
        for (const notice of result.notices) log(`ℹ ${notice}`);
      }
      const warnings = warningLines(result, options);
      if (warnings.length > 0) {
        if (!afterBlank) warn('');
        // The summary alone needs no header
        if (result.warnings.length > 0 || options.withWarnings === true) {
          warn('⚠ Warnings:');
          warn('');
        }
        for (const warning of warnings) warn(warning);
      }
      if (!afterBlank) log('');
      log(summaryLine(result));
    },
    fail: (error) => {
      if (error instanceof Error) {
        out.error(`\n✗ Build failed: ${error.message}`);
        if (error.cause instanceof Error) {
          out.error(`  Caused by: ${error.cause.message}`);
        }
      } else {
        out.error('\n✗ Build failed with an unknown error');
      }
    },
  };
}
