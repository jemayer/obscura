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

/**
 * The script on a simulated page. As in a browser, the computed
 * grid-template-columns lists the CSS columns plus an implicit column for
 * every card placed beyond them (grid-column: 3 in a 2-column grid).
 */
function simulatedGallery(cards: number, columns: number) {
  const items = Array.from({ length: cards }, () => ({
    style: { gridColumn: '', gridRowStart: '', gridRowEnd: '' },
    offsetHeight: 300,
  }));
  const state = { columns };
  const grid = {
    classList: { toggle: (): void => undefined },
    getAttribute: (name: string): string | null =>
      name === 'data-default-layout' ? 'masonry' : null,
    querySelectorAll: (sel: string): readonly unknown[] =>
      sel === '.gallery-item' ? items : [],
  };
  const listeners: Record<string, (() => void)[]> = {};
  const frames: (() => void)[] = [];
  const window = {
    addEventListener: (type: string, fn: () => void): void => {
      (listeners[type] ??= []).push(fn);
    },
  };
  const sandbox = {
    window,
    document: {
      querySelectorAll: (sel: string): readonly unknown[] =>
        sel === '.gallery-grid' ? [grid] : [],
      querySelector: (): unknown => grid,
      addEventListener: (): void => undefined,
    },
    localStorage: { getItem: (): null => null, setItem: (): void => undefined },
    requestAnimationFrame: (fn: () => void): number => frames.push(fn),
    getComputedStyle: (el: unknown) => {
      if (el !== grid) return { marginBottom: '0' };
      const used = Math.max(
        state.columns,
        ...items.map((i) => Number(i.style.gridColumn) || 0),
      );
      return { gridTemplateColumns: Array(used).fill('100px').join(' ') };
    },
  };
  const file = resolve(
    import.meta.dirname,
    '..',
    'assets',
    'js',
    'gallery-layout.js',
  );
  runInNewContext(readFileSync(file, 'utf-8'), sandbox);
  return {
    columnsOfCards: (): string[] => items.map((i) => i.style.gridColumn),
    resizeTo: (next: number): void => {
      state.columns = next;
      for (const fn of listeners['resize'] ?? []) fn();
      while (frames.length > 0) frames.shift()?.();
    },
  };
}

describe('kiezkicker masonry on the page', () => {
  it('uses the new column count after the screen narrows', () => {
    // An iPad turned from landscape (3 columns) to portrait (2 columns)
    const gallery = simulatedGallery(6, 3);
    expect(gallery.columnsOfCards()).toEqual(['1', '2', '3', '1', '2', '3']);
    gallery.resizeTo(2);
    expect(gallery.columnsOfCards()).toEqual(['1', '2', '1', '2', '1', '2']);
  });

  it('uses the new column count after the screen widens', () => {
    const gallery = simulatedGallery(6, 2);
    gallery.resizeTo(3);
    expect(gallery.columnsOfCards()).toEqual(['1', '2', '3', '1', '2', '3']);
  });
});
