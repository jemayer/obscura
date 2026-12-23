import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import { BuildProgress } from '../src/tui/build-progress.js';
import type { BuildEvent } from '../src/build-events.js';
import type { BuildResult } from '../src/build.js';

const PROJECT = '/home/me/site-project';

const RESULT: BuildResult = {
  success: true,
  warnings: [`⚠ Missing EXIF:\n  - ${PROJECT}/site/content/photos/a.jpg`],
  notices: ['No language set'],
  pageCount: 29,
  photoCount: 10,
  durationMs: 171,
  prunedImages: [],
};

function frame(events: readonly BuildEvent[], result?: BuildResult): string {
  const { lastFrame } = render(
    <BuildProgress
      events={events}
      clean={false}
      projectDir={PROJECT}
      {...(result ? { result } : {})}
    />,
  );
  return lastFrame() ?? '';
}

describe('BuildProgress', () => {
  it('shows a line per started stage, with ✓ and duration when ended', () => {
    const out = frame([
      { type: 'stage-start', stage: 'config' },
      { type: 'stage-end', stage: 'config', durationMs: 12 },
      { type: 'stage-start', stage: 'validate' },
    ]);
    expect(out).toMatch(/✓ config\s+12ms/u);
    expect(out).toContain('validate');
    expect(out).not.toMatch(/✓ validate/u);
  });

  it('shows n/total and the current photo while processing images', () => {
    const out = frame([
      { type: 'stage-start', stage: 'images' },
      {
        type: 'photo',
        index: 3,
        total: 10,
        slug: 'street/l1005559',
        fromCache: false,
      },
    ]);
    expect(out).toContain('3/10');
    expect(out).toContain('street/l1005559');
  });

  it('prints notices, warnings and the summary line', () => {
    const out = frame(
      [
        {
          type: 'notice',
          message: 'Image cache: 10/10 photos skipped (unchanged)',
        },
      ],
      RESULT,
    );
    expect(out).toContain('Image cache: 10/10 photos skipped (unchanged)');
    expect(out).toContain('ℹ No language set');
    expect(out).toContain('⚠ Missing EXIF');
    expect(out).toContain('✓ Built 29 pages, 10 photos in 171ms');
  });

  it('shows warning paths relative to the project', () => {
    const out = frame([], RESULT);
    expect(out).toContain('  - site/content/photos/a.jpg');
    expect(out).not.toContain(PROJECT);
  });
});
