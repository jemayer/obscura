import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { isPhotoFile } from './sidecar.js';
import type { Message } from './messages.js';

export interface GalleryFolderOptions {
  /**
   * Warn about entries without a folder (default true). Off when the
   * galleries come from the built-in default rather than galleries.yaml.
   */
  readonly checkMissingFolders?: boolean;
}

function noEntryMessage(folder: string, photos: number): Message {
  const count = photos === 1 ? '1 photo' : `${String(photos)} photos`;
  return {
    kind: 'warning',
    text: `Folder site/content/photos/${folder}/ has ${count} but no gallery configuration.`,
    details: [
      `Add an entry to site/config/galleries.yaml (slug: ${folder}) for the gallery to build.`,
    ],
  };
}

function caseMismatchMessage(folder: string, slug: string): Message {
  return {
    kind: 'warning',
    text: `Folder ${folder}/ and slug "${slug}" in galleries.yaml differ in case.`,
    details: [
      'This works on macOS and Windows, on Linux the gallery will stay empty. Rename one so they match.',
    ],
  };
}

function noFolderMessage(slug: string): Message {
  return {
    kind: 'warning',
    text: `Gallery "${slug}" in site/config/galleries.yaml has no folder.`,
    details: [
      `Create site/content/photos/${slug}/ for its photos, or remove the entry.`,
    ],
  };
}

/** The folders in photosDir (symlinks followed, hidden ones skipped), by name. */
async function listFolders(photosDir: string): Promise<string[]> {
  let entries: string[];
  try {
    entries = await readdir(photosDir);
  } catch {
    return [];
  }
  const folders: string[] = [];
  for (const entry of entries) {
    if (entry.startsWith('.')) continue;
    try {
      if ((await stat(join(photosDir, entry))).isDirectory()) {
        folders.push(entry);
      }
    } catch {
      // A broken symlink: not a folder
    }
  }
  return folders.sort();
}

async function countPhotos(dir: string): Promise<number> {
  try {
    return (await readdir(dir)).filter(isPhotoFile).length;
  } catch {
    return 0;
  }
}

/**
 * Compare the folders in site/content/photos/ with the gallery slugs from
 * galleries.yaml. Returns a warning for a folder with photos but no entry,
 * for a folder and a slug that differ only in case, and for an entry without
 * a folder: folders by name first, then entries in the order given.
 *
 * Names are compared in NFC, because macOS may hand back a folder name in
 * NFD while the slug in galleries.yaml is NFC. On macOS the build still finds
 * that folder; on Linux it finds it only if the name on disk is NFC too (a
 * folder copied with rsync or scp from an older Mac disk may be NFD; a git
 * checkout is NFC). That Linux case isn't warned about.
 */
export async function galleryFolderWarnings(
  photosDir: string,
  slugs: readonly string[],
  options: GalleryFolderOptions = {},
): Promise<readonly Message[]> {
  const nfc = (name: string): string => name.normalize('NFC');
  const folders = await listFolders(photosDir);

  // Exact matches first, so only what's left over is compared ignoring case
  const slugSet = new Set(slugs.map(nfc));
  const folderSet = new Set(folders.map(nfc));
  const leftFolders = folders.filter((f) => !slugSet.has(nfc(f)));
  const leftSlugs = slugs.filter((s) => !folderSet.has(nfc(s)));

  const warnings: Message[] = [];
  const pairedSlugs = new Set<string>();
  for (const folder of leftFolders) {
    const key = nfc(folder).toLowerCase();
    const slug = leftSlugs.find(
      (s) => !pairedSlugs.has(s) && nfc(s).toLowerCase() === key,
    );
    if (slug !== undefined) {
      pairedSlugs.add(slug);
      warnings.push(caseMismatchMessage(folder, slug));
      continue;
    }
    const photos = await countPhotos(join(photosDir, folder));
    if (photos > 0) warnings.push(noEntryMessage(folder, photos));
  }

  if (options.checkMissingFolders !== false) {
    for (const slug of leftSlugs) {
      if (!pairedSlugs.has(slug)) warnings.push(noFolderMessage(slug));
    }
  }
  return warnings;
}
