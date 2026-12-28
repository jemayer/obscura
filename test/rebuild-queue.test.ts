import { describe, expect, it } from 'vitest';
import { createRebuildQueue } from '../src/rebuild-queue.js';

// Changes during a rebuild used to be dropped (obscura-ov4m)

/** A queue whose rebuilds end only when the test says so. */
function manualQueue(): {
  changed: (path: string) => void;
  started: string[];
  finish: () => Promise<void>;
} {
  const started: string[] = [];
  let resolveRun = (): void => undefined;
  const changed = createRebuildQueue((path) => {
    started.push(path);
    return new Promise<void>((resolve) => {
      resolveRun = resolve;
    });
  });
  const settle = (): Promise<void> =>
    new Promise((resolve) => setImmediate(resolve));
  return {
    changed,
    started,
    finish: () => {
      resolveRun();
      return settle();
    },
  };
}

describe('createRebuildQueue', () => {
  it('rebuilds at once for a change while idle, and only once', async () => {
    const queue = manualQueue();
    queue.changed('a');
    expect(queue.started).toEqual(['a']);
    await queue.finish();
    expect(queue.started).toEqual(['a']);
  });

  it('rebuilds once more for a change during a rebuild', async () => {
    const queue = manualQueue();
    queue.changed('a');
    queue.changed('b');
    expect(queue.started).toEqual(['a']);
    await queue.finish();
    expect(queue.started).toEqual(['a', 'b']);
    await queue.finish();
    expect(queue.started).toEqual(['a', 'b']);
  });

  it('combines a burst of changes into one follow-up', async () => {
    const queue = manualQueue();
    queue.changed('a');
    for (let i = 1; i <= 50; i++) queue.changed(`burst-${String(i)}`);
    await queue.finish();
    await queue.finish();
    expect(queue.started).toEqual(['a', 'burst-50']);
  });

  it('keeps a change that arrives during the follow-up', async () => {
    const queue = manualQueue();
    queue.changed('a');
    queue.changed('b');
    await queue.finish();
    queue.changed('c');
    await queue.finish();
    await queue.finish();
    expect(queue.started).toEqual(['a', 'b', 'c']);
  });

  it('starts again for a change after it has been idle', async () => {
    const queue = manualQueue();
    queue.changed('a');
    await queue.finish();
    queue.changed('b');
    expect(queue.started).toEqual(['a', 'b']);
  });
});
