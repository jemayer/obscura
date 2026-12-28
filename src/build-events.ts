import type { BuildResult } from './build.js';
import type { Message } from './messages.js';

/** The pipeline sections `build()` reports, in the order they run. */
export type BuildStage =
  | 'config'
  | 'validate'
  | 'sidecars'
  | 'galleries'
  | 'posts'
  | 'pages'
  | 'images'
  | 'assets'
  | 'prune'
  | 'render';

/**
 * What `build()` reports while it runs. The pipeline never prints: the
 * command line decides how events are shown (ADR-021).
 *
 * `message` carries only messages that appear *during* a build (cache
 * status, config and image warnings, gallery folder and sidecar warnings).
 * The messages in `BuildResult` are reported once the build is done.
 */
export type BuildEvent =
  | { readonly type: 'stage-start'; readonly stage: BuildStage }
  | {
      readonly type: 'stage-end';
      readonly stage: BuildStage;
      readonly durationMs: number;
    }
  | {
      readonly type: 'photo';
      readonly index: number;
      readonly total: number;
      readonly slug: string;
      readonly fromCache: boolean;
    }
  | { readonly type: 'message'; readonly message: Message }
  | { readonly type: 'pruned'; readonly files: readonly string[] };

export type BuildEventSink = (event: BuildEvent) => void;

/** Shows a build to the user: plain text or a live terminal view. */
export interface BuildReporter {
  readonly start: (clean: boolean) => void;
  readonly onEvent: BuildEventSink;
  readonly finish: (result: BuildResult) => void | Promise<void>;
  readonly fail: (error: unknown) => void | Promise<void>;
}

/** Runs `fn` between a stage-start and a stage-end event. */
export async function stage<T>(
  emit: BuildEventSink,
  name: BuildStage,
  fn: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  emit({ type: 'stage-start', stage: name });
  const result = await fn();
  emit({
    type: 'stage-end',
    stage: name,
    durationMs: Math.round(performance.now() - started),
  });
  return result;
}
