import { describe, expect, it } from 'vitest';
import {
  SIDECAR_USAGE,
  parseSidecarArgs,
  runSidecarFlow,
  type SidecarFlowDeps,
  type SidecarOptions,
} from '../src/sidecar-flow.js';
import type { BuildOptions, BuildResult } from '../src/build.js';
import type { BuildReporter } from '../src/build-events.js';

describe('parseSidecarArgs', () => {
  it('has defaults', () => {
    expect(parseSidecarArgs([])).toEqual({
      build: false,
      clean: false,
      plain: false,
      galleries: [],
      filter: 'all',
      sort: 'name',
    });
  });

  it('reads --sort', () => {
    expect(parseSidecarArgs(['--sort', 'newest']).sort).toBe('newest');
    expect(parseSidecarArgs(['--sort=title']).sort).toBe('title');
    expect(() => parseSidecarArgs(['--sort', 'size'])).toThrow(/--sort/u);
  });

  it('reads every option', () => {
    expect(
      parseSidecarArgs([
        '--build',
        '--clean',
        '--plain',
        '--preview=256',
        '--gallery',
        'street',
        '--gallery=land',
        '--filter',
        'caption',
      ]),
    ).toEqual({
      build: true,
      clean: true,
      plain: true,
      preview: '256',
      galleries: ['street', 'land'],
      filter: 'caption',
      sort: 'name',
    });
  });

  it('accepts --filter hidden, and the usage names it', () => {
    expect(parseSidecarArgs(['--filter', 'hidden']).filter).toBe('hidden');
    expect(SIDECAR_USAGE).toContain('tags, hidden or all (default)');
  });

  it('accepts --filter incomplete', () => {
    expect(parseSidecarArgs(['--filter', 'incomplete']).filter).toBe(
      'incomplete',
    );
  });

  it('treats --no-preview as --preview=none', () => {
    expect(parseSidecarArgs(['--no-preview']).preview).toBe('none');
  });

  it('rejects unknown options and values with a usage hint', () => {
    expect(() => parseSidecarArgs(['--bild'])).toThrow(
      /Unknown option --bild[\s\S]*Usage/u,
    );
    expect(() => parseSidecarArgs(['--filter', 'colour'])).toThrow(/--filter/u);
    expect(() => parseSidecarArgs(['--preview=sixel'])).toThrow(/--preview/u);
    expect(() => parseSidecarArgs(['--gallery'])).toThrow(/--gallery/u);
  });
});

const RESULT: BuildResult = {
  success: true,
  messages: [],
  exifWarnings: [],
  pageCount: 1,
  photoCount: 1,
  durationMs: 1,
  prunedImages: [],
};

function deps(
  changed: boolean,
  options: {
    failFirstBuild?: boolean;
    failed?: readonly { filename: string; message: string }[];
    editError?: Error;
  } = {},
): SidecarFlowDeps & { calls: string[] } {
  const calls: string[] = [];
  const reporter: BuildReporter = {
    start: () => undefined,
    onEvent: () => undefined,
    finish: () => undefined,
    fail: () => {
      calls.push('fail');
    },
  };
  let builds = 0;
  return {
    calls,
    build: (opts: BuildOptions) => {
      builds++;
      calls.push(opts.clean === true ? 'build(clean)' : 'build');
      if (options.failFirstBuild === true && builds === 1) {
        return Promise.reject(new Error('Unsupported image format'));
      }
      return Promise.resolve(RESULT);
    },
    reporter: () => reporter,
    edit: () => {
      calls.push('edit');
      if (options.editError) return Promise.reject(options.editError);
      return Promise.resolve({ changed, failed: options.failed ?? [] });
    },
    log: (line) => {
      calls.push(`log: ${line}`);
    },
  };
}

const OPTIONS: SidecarOptions = parseSidecarArgs(['--build', '--clean']);

describe('runSidecarFlow', () => {
  it('--build runs build, editor, and a rebuild when something changed', async () => {
    const d = deps(true);
    expect(await runSidecarFlow(OPTIONS, d)).toBe(0);
    expect(d.calls).toEqual(['build(clean)', 'edit', 'build']);
  });

  it('--build rebuilds after a gallery toggle and names it', async () => {
    const base = deps(false);
    const d = {
      ...base,
      edit: () => {
        base.calls.push('edit');
        return Promise.resolve({
          changed: false,
          failed: [],
          galleries: [
            { title: 'Street', listed: false },
            { title: 'Land', listed: true },
          ],
        });
      },
    };
    expect(await runSidecarFlow(OPTIONS, d)).toBe(0);
    expect(d.calls).toEqual([
      'build(clean)',
      'edit',
      'log: Unlisted Street.',
      'log: Listed Land again.',
      'build',
    ]);
  });

  it('--build skips the rebuild when nothing changed', async () => {
    const d = deps(false);
    expect(await runSidecarFlow(OPTIONS, d)).toBe(0);
    expect(d.calls).toEqual([
      'build(clean)',
      'edit',
      'log: Nothing changed, site is up to date.',
    ]);
  });

  it('--build does not open the editor when the first build fails', async () => {
    const d = deps(true, { failFirstBuild: true });
    expect(await runSidecarFlow(OPTIONS, d)).toBe(1);
    expect(d.calls).toEqual(['build(clean)', 'fail']);
  });

  it('without --build only the editor runs', async () => {
    const d = deps(true);
    expect(await runSidecarFlow(parseSidecarArgs([]), d)).toBe(0);
    expect(d.calls).toEqual(['edit']);
  });

  it('names sidecars that could not be saved and exits with 1', async () => {
    const d = deps(true, {
      failed: [{ filename: 'alpha.jpg', message: 'bad yaml' }],
    });
    expect(await runSidecarFlow(OPTIONS, d)).toBe(1);
    expect(d.calls).toEqual([
      'build(clean)',
      'edit',
      'log: ✗ Not saved: alpha.jpg (bad yaml)',
      'build',
    ]);
  });

  it('reports an editor that could not load its photos, with exit code 1', async () => {
    const d = deps(false, { editError: new Error('EACCES: land') });
    expect(await runSidecarFlow(OPTIONS, d)).toBe(1);
    expect(d.calls).toEqual(['build(clean)', 'edit', 'log: ✗ EACCES: land']);
  });
});
