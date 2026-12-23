import type { BuildResult } from './build.js';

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
 * `notice` and `warning` carry only lines that appear *during* a build
 * (cache summary, config and image warnings). The notices and warnings in
 * `BuildResult` are reported once the build is done.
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
  | { readonly type: 'notice'; readonly message: string }
  | { readonly type: 'warning'; readonly message: string }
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
