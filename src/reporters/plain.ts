import type { BuildReporter } from '../build-events.js';
import type { BuildResult } from '../build.js';
import { formatPrunedImages } from '../image-prune.js';

/** The last line of every successful build. */
export function summaryLine(result: BuildResult): string {
  return `✓ Built ${String(result.pageCount)} pages, ${String(result.photoCount)} photos in ${String(result.durationMs)}ms`;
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
export function createPlainReporter(out: TextOutput = console): BuildReporter {
  return {
    start: (clean) => {
      out.log(
        clean ? 'Obscura — clean build…\n' : 'Obscura — building site…\n',
      );
    },
    onEvent: (event) => {
      switch (event.type) {
        case 'notice':
          out.log(event.message);
          break;
        case 'warning':
          out.warn(event.message);
          break;
        case 'pruned':
          for (const line of formatPrunedImages(event.files)) out.log(line);
          break;
        default:
          break;
      }
    },
    finish: (result) => {
      for (const notice of result.notices) out.log(`ℹ ${notice}`);
      if (result.warnings.length > 0) {
        out.warn('\n⚠ Warnings:\n');
        for (const warning of result.warnings) out.warn(warning);
        out.warn('');
      }
      out.log(summaryLine(result));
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
