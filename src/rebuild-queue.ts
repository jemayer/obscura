/**
 * Runs one rebuild at a time for `npm run dev`. Changes that arrive during a
 * rebuild are combined into one more, started when it ends with the path of
 * the last change: the running one may have read the files before they
 * changed (obscura-ov4m).
 *
 * This can't loop by itself: only a changed file starts a rebuild, and all a
 * build writes into the watched folders are sidecars that don't exist yet.
 *
 * `rebuild` must handle its own errors.
 */
export function createRebuildQueue(
  rebuild: (changedPath: string) => Promise<void>,
): (changedPath: string) => void {
  let running = false;
  let pending: string | undefined;

  const run = async (changedPath: string): Promise<void> => {
    running = true;
    let next: string | undefined = changedPath;
    while (next !== undefined) {
      pending = undefined;
      await rebuild(next);
      next = pending;
    }
    running = false;
  };

  return (changedPath) => {
    if (running) pending = changedPath;
    else void run(changedPath);
  };
}
