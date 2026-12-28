import { readdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import sharp from 'sharp';
import { ErrorWithDetails } from './messages.js';

const SUPPORTED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.tiff',
  '.tif',
  '.webp',
]);

export class UnsupportedImageFormatError extends Error {
  readonly filePath: string;

  constructor(filePath: string) {
    super(
      `Unsupported image format: ${filePath}. Please export to JPEG, PNG, TIFF, or WebP.`,
    );
    this.name = 'UnsupportedImageFormatError';
    this.filePath = filePath;
  }
}

/** A photo sharp can't decode. sharp's own errors don't name the file. */
export class UnreadablePhotoError extends ErrorWithDetails {
  constructor(filePath: string, cause: unknown) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    super(
      `Can't read photo ${filePath}.`,
      [
        `Reason: ${reason.split('\n')[0] ?? ''}`,
        'The file may be damaged or only partly copied. Export or copy it again, or take it out of the folder.',
      ],
      { cause },
    );
    this.name = 'UnreadablePhotoError';
  }
}

/**
 * Photos that are no images at all. Reads only the start of each file, so
 * it is fast, but a photo that is cut off passes; the build finds that one.
 */
export async function findUnreadablePhotos(
  paths: readonly string[],
): Promise<readonly UnreadablePhotoError[]> {
  const unreadable: UnreadablePhotoError[] = [];
  for (const path of paths) {
    try {
      await sharp(path).metadata();
    } catch (error: unknown) {
      unreadable.push(new UnreadablePhotoError(path, error));
    }
  }
  return unreadable;
}

/**
 * Image formats a photographer may drop into a gallery that Obscura can't
 * read: these fail the build with a hint to export. Every other file that
 * isn't a supported photo (sidecars, Markdown, Thumbs.db, desktop.ini,
 * Lightroom's .xmp, notes) is ignored, as the rest of the pipeline does.
 */
const UNSUPPORTED_IMAGE_EXTENSIONS = new Set([
  // phone and modern formats
  '.heic',
  '.heif',
  '.avif',
  '.jxl',
  '.jp2',
  '.gif',
  '.bmp',
  // editors
  '.psd',
  '.psb',
  // camera RAW
  '.dng',
  '.cr2',
  '.cr3',
  '.crw',
  '.nef',
  '.nrw',
  '.arw',
  '.srf',
  '.sr2',
  '.orf',
  '.rw2',
  '.raf',
  '.pef',
  '.srw',
  '.x3f',
  '.rwl',
  '.3fr',
  '.iiq',
  '.erf',
  '.mrw',
  '.kdc',
  '.dcr',
]);

function isImageLikeFile(filename: string): boolean {
  if (filename.startsWith('.')) return false;
  const ext = extname(filename).toLowerCase();
  return SUPPORTED_EXTENSIONS.has(ext) || UNSUPPORTED_IMAGE_EXTENSIONS.has(ext);
}

function isSupportedFormat(filename: string): boolean {
  return SUPPORTED_EXTENSIONS.has(extname(filename).toLowerCase());
}

export async function validateGalleryFormats(
  galleryDir: string,
): Promise<void> {
  let entries: string[];
  try {
    const dirEntries = await readdir(galleryDir);
    entries = dirEntries.filter(isImageLikeFile);
  } catch {
    return;
  }

  for (const entry of entries) {
    if (!isSupportedFormat(entry)) {
      throw new UnsupportedImageFormatError(resolve(galleryDir, entry));
    }
  }
}

export async function validateAllGalleryFormats(
  photosDir: string,
  gallerySlugs: readonly string[],
): Promise<void> {
  for (const slug of gallerySlugs) {
    await validateGalleryFormats(resolve(photosDir, slug));
  }
}
