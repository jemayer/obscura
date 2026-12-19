import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

/**
 * The Kiezkicker gallery script places masonry cards itself (shortest
 * column, leftmost on near-ties), so a row of similar cards always fills
 * left to right and never depends on pixel rounding. The placement rule is
 * a pure function the script exposes as `window.KKMasonry.place`.
 */

interface Placement {
  readonly column: number;
  readonly rowStart: number;
  readonly span: number;
}

type Place = (
  heights: readonly number[],
  columns: number,
  unit?: number,
  tolerance?: number,
) => Placement[];

function loadPlace(): Place {
  const file = resolve(
    import.meta.dirname,
    '..',
    'themes',
    'kiezkicker',
    'assets',
    'js',
    'gallery-layout.js',
  );
  const sandbox: { window: { KKMasonry?: { place: Place } } } = {
    window: {},
  };
  runInNewContext(readFileSync(file, 'utf-8'), sandbox);
  const place = sandbox.window.KKMasonry?.place;
  if (!place) throw new Error('KKMasonry.place not exposed');
  return place;
}

describe('kiezkicker masonry placement', () => {
  const place = loadPlace();

  it('fills a row of equal cards left to right', () => {
    const result = place([320, 320, 320, 320, 320, 320], 4);
    expect(result.map((p) => p.column)).toEqual([1, 2, 3, 4, 1, 2]);
    expect(result[4]?.rowStart).toBe(result[5]?.rowStart);
  });

  it('ignores differences of a few pixels', () => {
    // Label tape and font rendering make cards differ slightly; the third
    // card is the shortest by 7px, but the next card still goes left.
    const result = place([329, 326, 322, 329, 329, 326], 4);
    expect(result.map((p) => p.column)).toEqual([1, 2, 3, 4, 1, 2]);
  });

  it('fills a clearly shorter column first', () => {
    const result = place([600, 300, 600, 300], 3);
    expect(result.map((p) => p.column)).toEqual([1, 2, 3, 2]);
    // under the 300px card (75 rows of 4px)
    expect(result[3]?.rowStart).toBe(76);
  });

  it('measures in 4px rows', () => {
    const [first] = place([329], 3);
    expect(first).toEqual({ column: 1, rowStart: 1, span: 83 });
  });

  it('stacks everything in one column on phones', () => {
    const result = place([200, 300, 250], 1);
    expect(result.map((p) => [p.column, p.rowStart])).toEqual([
      [1, 1],
      [1, 51],
      [1, 126],
    ]);
  });
});
