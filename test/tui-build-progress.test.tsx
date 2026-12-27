import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import { BuildProgress } from '../src/tui/build-progress.js';
import type { BuildEvent } from '../src/build-events.js';
import type { BuildResult } from '../src/build.js';
import { exifSummaryMessage } from '../src/exif.js';
import { renderMessage } from '../src/messages.js';

const PROJECT = '/home/me/site-project';

const RESULT: BuildResult = {
  success: true,
  messages: [
    { kind: 'notice', text: 'No language set' },
    { kind: 'warning', text: 'Tags "a" and "A" have the same URL' },
  ],
  exifWarnings: [
    { filePath: `${PROJECT}/site/content/photos/a.jpg`, issues: ['no date'] },
  ],
  pageCount: 29,
  photoCount: 10,
  durationMs: 171,
  prunedImages: [],
};

function frame(
  events: readonly BuildEvent[],
  result?: BuildResult,
  withWarnings = false,
): string {
  const { lastFrame } = render(
    <BuildProgress
      events={events}
      clean={false}
      projectDir={PROJECT}
      withWarnings={withWarnings}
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
          type: 'message',
          message: {
            kind: 'status',
            text: 'Image cache: 10/10 photos skipped (unchanged)',
          },
        },
      ],
      RESULT,
    );
    expect(out).toContain('→ Image cache: 10/10 photos skipped (unchanged)');
    expect(out).toContain('ℹ No language set');
    expect(out).toContain('⚠ Tags "a" and "A" have the same URL');
    expect(out).toContain(renderMessage(exifSummaryMessage(1)));
    expect(out).toContain('✓ Built 29 pages, 10 photos in 171ms');
  });

  it('sets notices, warnings and the summary line apart with empty lines', () => {
    const out = frame(
      [
        {
          type: 'message',
          message: {
            kind: 'status',
            text: 'Image cache: 10/10 photos skipped',
          },
        },
      ],
      RESULT,
    );
    expect(out).toMatch(
      /skipped\n *\nℹ No language set\n *\n⚠ Tags[^\n]*\n *\n⚠ 1 photo[^\n]*\n {2}List them[^\n]*\n *\n✓ Built/u,
    );
  });

  it('sets immediate warnings apart with one empty line before and after', () => {
    const out = frame([
      { type: 'stage-end', stage: 'validate', durationMs: 3 },
      {
        type: 'message',
        message: { kind: 'warning', text: 'A', details: ['a'] },
      },
      {
        type: 'message',
        message: { kind: 'warning', text: 'B', details: ['b'] },
      },
      {
        type: 'message',
        message: { kind: 'status', text: 'Image cache: 10/10' },
      },
    ]);
    expect(out).toMatch(
      /validate[^\n]*\n *\n⚠ A\n {2}a\n *\n⚠ B\n {2}b\n *\n→ Image cache/u,
    );
  });

  it('lists the EXIF warnings, relative to the project, with --with-warnings', () => {
    const out = frame([], RESULT, true);
    expect(out).not.toContain('incomplete EXIF data');
    expect(out).toContain('  - site/content/photos/a.jpg (no date)');
    expect(out).not.toContain(PROJECT);
  });
});
