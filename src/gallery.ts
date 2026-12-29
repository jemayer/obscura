import { readdir } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import type { Gallery, GalleryEntry, Photo } from './types.js';
import { exifWarningAfterMerge, readExif } from './exif.js';
import type { ExifWarning } from './exif.js';
import { loadAndMergeMetadata, UnreadableSidecarsError } from './metadata.js';
import { isPhotoFile, sidecarPathForPhoto } from './sidecar.js';
import type { UnreadableValue } from './sidecar-values.js';
import { SlugIndex } from './slugs.js';
import type { FileProblem } from './yaml-errors.js';

/** A sidecar with a `listed` that isn't true or false, and that value. */
export interface ListedWarning {
  readonly path: string;
  readonly value: unknown;
}

/** A value in a sidecar that can't be read (ADR-023). */
export interface ValueWarning {
  readonly path: string;
  readonly value: UnreadableValue;
}

/** A sidecar that can't be read, its path relative to the project. */
type UnreadableSidecar = FileProblem & { readonly path: string };

export interface LoadGalleriesResult {
  readonly galleries: readonly Gallery[];
  readonly slugIndex: SlugIndex;
  readonly warnings: readonly ExifWarning[];
  /** Sidecars whose `listed` can't be read; their photos stay listed. */
  readonly listedWarnings: readonly ListedWarning[];
  /** Other sidecar values that can't be read; the photos go without. */
  readonly valueWarnings: readonly ValueWarning[];
}

async function loadPhotosForGallery(
  gallerySlug: string,
  galleryDir: string,
  slugIndex: SlugIndex,
  warnings: ExifWarning[],
  listedWarnings: ListedWarning[],
  valueWarnings: ValueWarning[],
  unreadable: UnreadableSidecar[],
  defaultLicense: string,
  defaultPhotographer: string,
): Promise<Photo[]> {
  let entries: string[];
  try {
    const dirEntries = await readdir(galleryDir);
    entries = dirEntries.filter(isPhotoFile).sort();
  } catch {
    return [];
  }

  const photos: Photo[] = [];

  for (const entry of entries) {
    const sourcePath = resolve(galleryDir, entry);
    const slug = slugIndex.register(gallerySlug, entry, sourcePath);

    const exifResult = await readExif(sourcePath);
    const {
      metadata,
      invalidListed,
      listedValue,
      unreadable: unreadableValues,
      problem,
    } = await loadAndMergeMetadata(
      sourcePath,
      exifResult.data,
      defaultLicense,
      defaultPhotographer,
    );
    if (problem) {
      const file = basename(sidecarPathForPhoto(sourcePath));
      unreadable.push({
        path: `site/content/photos/${gallerySlug}/${file}`,
        ...problem,
      });
    }
    if (invalidListed) {
      listedWarnings.push({
        path: sidecarPathForPhoto(sourcePath),
        value: listedValue,
      });
    }
    for (const value of unreadableValues) {
      valueWarnings.push({ path: sidecarPathForPhoto(sourcePath), value });
    }

    // Warn only about what the site still lacks once the sidecar is merged
    const warning = exifWarningAfterMerge(
      sourcePath,
      exifResult.warning,
      metadata,
    );
    if (warning) {
      warnings.push(warning);
    }

    photos.push({
      slug,
      gallerySlug,
      sourcePath,
      metadata,
      exif: exifResult.data,
      variants: [],
      thumbnailPath: '',
    });
  }

  photos.sort((a, b) => {
    const dateA = a.metadata.date ?? a.exif.date ?? new Date(0);
    const dateB = b.metadata.date ?? b.exif.date ?? new Date(0);
    return dateB.getTime() - dateA.getTime();
  });

  return photos;
}

/**
 * Loads every configured gallery. Throws an UnreadableSidecarsError naming
 * all sidecars that can't be read.
 */
export async function loadGalleries(
  photosDir: string,
  galleryEntries: readonly GalleryEntry[],
  defaultLicense: string = 'all-rights-reserved',
  defaultPhotographer: string = '',
): Promise<LoadGalleriesResult> {
  const slugIndex = new SlugIndex();
  const warnings: ExifWarning[] = [];
  const listedWarnings: ListedWarning[] = [];
  const valueWarnings: ValueWarning[] = [];
  const unreadable: UnreadableSidecar[] = [];
  const galleries: Gallery[] = [];

  for (const entry of galleryEntries) {
    const galleryDir = resolve(photosDir, entry.slug);
    const photos = await loadPhotosForGallery(
      entry.slug,
      galleryDir,
      slugIndex,
      warnings,
      listedWarnings,
      valueWarnings,
      unreadable,
      defaultLicense,
      defaultPhotographer,
    );

    // Hidden photos get their pages but are in no list (obscura-cgf1)
    const hiddenPhotos = photos.filter((p) => p.metadata.listed === false);
    const gallery: Gallery = {
      slug: entry.slug,
      title: entry.title,
      listed: entry.listed,
      layout: entry.layout,
      photos: photos.filter((p) => p.metadata.listed !== false),
      ...(hiddenPhotos.length > 0 ? { hiddenPhotos } : {}),
    };
    if (entry.description !== undefined) {
      galleries.push({ ...gallery, description: entry.description });
    } else {
      galleries.push(gallery);
    }
  }

  if (unreadable.length > 0) throw new UnreadableSidecarsError(unreadable);

  return { galleries, slugIndex, warnings, listedWarnings, valueWarnings };
}
