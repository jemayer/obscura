import { readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Gallery, GalleryEntry, Photo } from './types.js';
import { exifWarningAfterMerge, readExif } from './exif.js';
import type { ExifWarning } from './exif.js';
import { loadAndMergeMetadata } from './metadata.js';
import { isPhotoFile, sidecarPathForPhoto } from './sidecar.js';
import { SlugIndex } from './slugs.js';

/** A sidecar with a `listed` that isn't true or false, and that value. */
export interface ListedWarning {
  readonly path: string;
  readonly value: unknown;
}

export interface LoadGalleriesResult {
  readonly galleries: readonly Gallery[];
  readonly slugIndex: SlugIndex;
  readonly warnings: readonly ExifWarning[];
  /** Sidecars whose `listed` can't be read; their photos stay listed. */
  readonly listedWarnings: readonly ListedWarning[];
}

async function loadPhotosForGallery(
  gallerySlug: string,
  galleryDir: string,
  slugIndex: SlugIndex,
  warnings: ExifWarning[],
  listedWarnings: ListedWarning[],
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
    const { metadata, invalidListed, listedValue } = await loadAndMergeMetadata(
      sourcePath,
      exifResult.data,
      defaultLicense,
      defaultPhotographer,
    );
    if (invalidListed) {
      listedWarnings.push({
        path: sidecarPathForPhoto(sourcePath),
        value: listedValue,
      });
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

export async function loadGalleries(
  photosDir: string,
  galleryEntries: readonly GalleryEntry[],
  defaultLicense: string = 'all-rights-reserved',
  defaultPhotographer: string = '',
): Promise<LoadGalleriesResult> {
  const slugIndex = new SlugIndex();
  const warnings: ExifWarning[] = [];
  const listedWarnings: ListedWarning[] = [];
  const galleries: Gallery[] = [];

  for (const entry of galleryEntries) {
    const galleryDir = resolve(photosDir, entry.slug);
    const photos = await loadPhotosForGallery(
      entry.slug,
      galleryDir,
      slugIndex,
      warnings,
      listedWarnings,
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

  return { galleries, slugIndex, warnings, listedWarnings };
}
