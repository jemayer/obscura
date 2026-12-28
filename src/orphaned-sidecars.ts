import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { isPhotoFile, sidecarPathForPhoto } from './sidecar.js';
import type { Message } from './messages.js';

/**
 * Whether a file name is that of a sidecar. Hidden files don't count (macOS
 * writes ._photo.yaml to some disks), nor does .ref.yaml, the name reserved
 * for references to photos in other galleries (obscura-rzru).
 */
function isSidecarFile(filename: string): boolean {
  return (
    filename.endsWith('.yaml') &&
    !filename.endsWith('.ref.yaml') &&
    !filename.startsWith('.')
  );
}

/** What identifies a file on disk; undefined if there is none. */
async function fileId(path: string): Promise<string | undefined> {
  try {
    const info = await stat(path, { bigint: true });
    return info.isFile()
      ? `${String(info.dev)}:${String(info.ino)}`
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The sidecars in a gallery folder that belong to no photo, by name.
 * Compares files rather than names: on macOS and Windows, PHOTO.jpg uses
 * photo.yaml, on Linux it doesn't.
 */
async function findOrphans(
  galleryDir: string,
  photos: readonly string[],
  sidecars: readonly string[],
): Promise<readonly string[]> {
  const used = new Set(
    await Promise.all(
      photos.map((p) => fileId(sidecarPathForPhoto(join(galleryDir, p)))),
    ),
  );
  const orphans: string[] = [];
  for (const sidecar of sidecars) {
    const id = await fileId(join(galleryDir, sidecar));
    if (id !== undefined && !used.has(id)) orphans.push(sidecar);
  }
  return orphans.sort();
}

function orphansMessage(slug: string, orphans: readonly string[]): Message {
  const start =
    orphans.length === 1
      ? `1 sidecar in site/content/photos/${slug}/ has`
      : `${String(orphans.length)} sidecars in site/content/photos/${slug}/ have`;
  return {
    kind: 'warning',
    text: `${start} no photo of the same name:`,
    details: [
      ...orphans.map((file) => `- ${file}`),
      'Photo renamed? Rename its old sidecar to match, replacing a newly generated one. Photo deleted? Delete the sidecar too.',
    ],
  };
}

function noPhotosMessage(slug: string, sidecars: number): Message {
  const count = sidecars === 1 ? '1 sidecar' : `${String(sidecars)} sidecars`;
  return {
    kind: 'warning',
    text: `site/content/photos/${slug}/ has ${count} but no photos.`,
    details: [
      'Copy the photos into the folder; the gallery stays empty until then.',
    ],
  };
}

/**
 * Warn about sidecars whose photo is gone, for example renamed: their texts
 * are not on the site. One warning per gallery; a gallery without any photos,
 * as in a fresh clone (ADR-011), is only summed up.
 */
export async function orphanedSidecarWarnings(
  photosDir: string,
  slugs: readonly string[],
): Promise<readonly Message[]> {
  const warnings: Message[] = [];
  for (const slug of slugs) {
    const galleryDir = join(photosDir, slug);
    let entries: string[];
    try {
      entries = await readdir(galleryDir);
    } catch {
      continue; // No folder: galleryFolderWarnings reports it
    }
    const photos = entries.filter(isPhotoFile);
    const sidecars = entries.filter(isSidecarFile);
    const orphans = await findOrphans(galleryDir, photos, sidecars);
    if (orphans.length === 0) continue;
    warnings.push(
      photos.length === 0
        ? noPhotosMessage(slug, orphans.length)
        : orphansMessage(slug, orphans),
    );
  }
  return warnings;
}
