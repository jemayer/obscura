import { lstat, readdir, rm, rmdir, stat } from 'node:fs/promises';
import { relative, resolve, sep } from 'node:path';
import type { Message } from './messages.js';

/**
 * Delete every file under `dist/assets/images/` that the current build did
 * not produce: images of deleted, renamed or moved photos, of galleries no
 * longer in the config, and leftovers from older Obscura versions. Empty
 * folders are removed too.
 *
 * `keep` holds the web paths of everything this build wrote there
 * (`/assets/images/<gallery>/<file>`, plus logos). Deciding by this build's
 * output rather than the old cache manifest also catches files the manifest
 * never knew about.
 *
 * A file is also kept if it *is* one of the produced files under another
 * spelling (same inode): on case-insensitive file systems `L1005559-400w.webp`
 * and `l1005559-400w.webp` are one file, and deleting it would delete an
 * image this build just wrote.
 *
 * Returns the removed files as paths relative to `dist/`, sorted.
 */
export async function pruneOrphanedImages(
  distDir: string,
  keep: Iterable<string>,
): Promise<string[]> {
  const imagesDir = resolve(distDir, 'assets', 'images');
  const keepPaths = new Set(
    [...keep].map((webPath) => resolve(distDir, webPath.replace(/^\/+/u, ''))),
  );
  const keepInodes = new Set<string>();
  for (const path of keepPaths) {
    try {
      const info = await stat(path);
      keepInodes.add(`${String(info.dev)}:${String(info.ino)}`);
    } catch {
      // Not on disk: nothing to protect
    }
  }
  const removed: string[] = [];

  async function walk(dir: string): Promise<boolean> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return false;
    }
    let empty = true;
    for (const entry of entries) {
      const path = resolve(dir, entry.name);
      // Symlinks count as files: rm removes the link, never its target.
      if (entry.isDirectory()) {
        if (await walk(path)) {
          await rmdir(path);
        } else {
          empty = false;
        }
      } else if (keepPaths.has(path) || (await isKeptFile(path))) {
        empty = false;
      } else {
        await rm(path, { force: true });
        removed.push(relative(distDir, path).split(sep).join('/'));
      }
    }
    return empty;
  }

  async function isKeptFile(path: string): Promise<boolean> {
    const info = await lstat(path);
    return keepInodes.has(`${String(info.dev)}:${String(info.ino)}`);
  }

  await walk(imagesDir);
  return removed.sort();
}

/**
 * Summarise removed image files for the build log, grouped by photo:
 *
 *   Removed 5 image files no longer used by any photo:
 *     - assets/images/sample/sample-06-{400w,800w,thumb}.webp
 *
 * A status message; undefined when nothing was removed.
 */
export function prunedImagesMessage(
  removed: readonly string[],
): Message | undefined {
  if (removed.length === 0) return undefined;

  const groups = new Map<string, string[]>();
  const singles: string[] = [];
  for (const file of removed) {
    const match = /^(.*)-(\d+w|thumb)\.webp$/u.exec(file);
    if (match?.[1] !== undefined && match[2] !== undefined) {
      const suffixes = groups.get(match[1]) ?? [];
      suffixes.push(match[2]);
      groups.set(match[1], suffixes);
    } else {
      singles.push(file);
    }
  }

  const lines = [...groups].map(([base, suffixes]) => {
    const sorted = suffixes.sort(bySuffix);
    return sorted.length === 1
      ? `- ${base}-${sorted[0] ?? ''}.webp`
      : `- ${base}-{${sorted.join(',')}}.webp`;
  });
  for (const file of singles) lines.push(`- ${file}`);

  const count = removed.length;
  return {
    kind: 'status',
    text: `Removed ${String(count)} image file${count === 1 ? '' : 's'} no longer used by any photo:`,
    details: lines.sort(),
  };
}

/** Widths ascending, thumbnail last: 400w, 800w, 1200w, thumb. */
function bySuffix(a: string, b: string): number {
  const wa = a === 'thumb' ? Infinity : parseInt(a, 10);
  const wb = b === 'thumb' ? Infinity : parseInt(b, 10);
  return wa - wb;
}
