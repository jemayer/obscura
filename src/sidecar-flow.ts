import type { BuildOptions, BuildResult } from './build.js';
import type { BuildReporter } from './build-events.js';
import { errorText } from './messages.js';
import { SIDECAR_FILTERS, type SidecarFilter } from './sidecar-filters.js';
import { SIDECAR_SORTS, type SidecarSort } from './sidecar-sort.js';
import { PREVIEW_KINDS, type PreviewKind } from './terminal/capabilities.js';
import type { EditorResult } from './tui/sidecar-app.js';

/** Options of `npm run sidecar`. */
export interface SidecarOptions {
  readonly build: boolean;
  readonly clean: boolean;
  readonly plain: boolean;
  readonly preview?: PreviewKind;
  readonly galleries: readonly string[];
  readonly filter: SidecarFilter;
  readonly sort: SidecarSort;
}

export const SIDECAR_USAGE = `Usage: npm run sidecar -- [options]

  --build              build the site first, rebuild after editing if anything changed
  --clean              with --build: start with a clean build
  --plain              step-by-step editor instead of the full-screen one
  --gallery <slug>     edit this gallery (repeatable); default: ask
  --filter <filter>    incomplete, title, location, caption, tags, hidden or all (default)
  --sort <order>       name (default), newest, oldest or title
  --preview=<kind>     kitty, iterm, truecolor, 256 or none (default: detected)
  --no-preview         same as --preview=none`;

function usageError(message: string): Error {
  return new Error(`${message}\n\n${SIDECAR_USAGE}`);
}

/** Parses `process.argv.slice(2)`; throws with the usage text on mistakes. */
export function parseSidecarArgs(argv: readonly string[]): SidecarOptions {
  let build = false;
  let clean = false;
  let plain = false;
  let preview: PreviewKind | undefined;
  const galleries: string[] = [];
  let filter: SidecarFilter = 'all';
  let sort: SidecarSort = 'name';

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? '';
    const [name, inline] = arg.includes('=')
      ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)]
      : [arg, undefined];
    const value = (): string => {
      const v = inline ?? argv[++i];
      if (v === undefined || v === '' || v.startsWith('--')) {
        throw usageError(`${name} needs a value.`);
      }
      return v;
    };
    switch (name) {
      case '--build':
        build = true;
        break;
      case '--clean':
        clean = true;
        break;
      case '--plain':
        plain = true;
        break;
      case '--no-preview':
        preview = 'none';
        break;
      case '--preview': {
        const v = value();
        const kind = PREVIEW_KINDS.find((k) => k === v);
        if (!kind) throw usageError(`--preview can't be "${v}".`);
        preview = kind;
        break;
      }
      case '--gallery':
        galleries.push(value());
        break;
      case '--filter': {
        const v = value();
        const f = SIDECAR_FILTERS.find((x) => x === v);
        if (!f) throw usageError(`--filter can't be "${v}".`);
        filter = f;
        break;
      }
      case '--sort': {
        const v = value();
        const found = SIDECAR_SORTS.find((x) => x === v);
        if (!found) throw usageError(`--sort can't be "${v}".`);
        sort = found;
        break;
      }
      default:
        throw usageError(`Unknown option ${arg}.`);
    }
  }
  return {
    build,
    clean,
    plain,
    ...(preview !== undefined ? { preview } : {}),
    galleries,
    filter,
    sort,
  };
}

export interface SidecarFlowDeps {
  readonly build: (options: BuildOptions) => Promise<BuildResult>;
  readonly reporter: () => BuildReporter;
  /** Runs the editor (either kind) until the user quits. */
  readonly edit: () => Promise<EditorResult>;
  readonly log: (line: string) => void;
}

async function reportedBuild(
  deps: SidecarFlowDeps,
  clean: boolean,
): Promise<boolean> {
  const reporter = deps.reporter();
  reporter.start(clean);
  try {
    const result = await deps.build({ clean, onEvent: reporter.onEvent });
    await reporter.finish(result);
    return true;
  } catch (error: unknown) {
    await reporter.fail(error);
    return false;
  }
}

/**
 * `sidecar`, and with `--build`: build → edit → rebuild if anything changed.
 * Resolves with the process exit code.
 */
export async function runSidecarFlow(
  options: SidecarOptions,
  deps: SidecarFlowDeps,
): Promise<number> {
  if (options.build && !(await reportedBuild(deps, options.clean))) return 1;
  let result: EditorResult;
  try {
    result = await deps.edit();
  } catch (error: unknown) {
    deps.log(`✗ ${errorText(error)}`);
    return 1;
  }
  const { failed } = result;
  const galleries = result.galleries ?? [];
  for (const f of failed) {
    deps.log(`✗ Not saved: ${f.filename} (${f.message})`);
  }
  for (const g of galleries) {
    deps.log(g.listed ? `Listed ${g.title} again.` : `Unlisted ${g.title}.`);
  }
  const changed = result.changed || galleries.length > 0;
  const code = failed.length > 0 ? 1 : 0;
  if (!options.build) return code;
  if (!changed) {
    deps.log('Nothing changed, site is up to date.');
    return code;
  }
  return (await reportedBuild(deps, false)) ? code : 1;
}
