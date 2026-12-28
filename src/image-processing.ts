import { mkdir, rm } from 'node:fs/promises';
import { resolve, basename } from 'node:path';
import sharp from 'sharp';
import { UnreadablePhotoError } from './image-validation.js';
import type { ImageConfig, ImageVariant } from './types.js';
import { slugifyFilename } from './slugs.js';
import type { Message } from './messages.js';

const THUMBNAIL_WIDTH = 400;

/**
 * Version of the image-processing logic itself.
 *
 * The image cache keys entries on the source bytes and the config parameters,
 * neither of which changes when this file does. Bump this whenever a change
 * here alters the *pixels* of the variants a given source produces (sizes,
 * encoder settings), so existing caches invalidate instead of quietly serving
 * stale output.
 *
 * Do NOT bump it for naming changes (`imageWebPath`): the cache renames files
 * whose stored names no longer match, without re-encoding (ADR-013). Version 3
 * (ADR-019) was bumped for a naming change before that existed, and re-encoded
 * every photo of every site once.
 */
export const IMAGE_PIPELINE_VERSION = 3;

/**
 * Scale a source down so its longest side fits within `maxDimension`.
 * Never enlarges: a source already inside the box is returned unchanged.
 */
export function effectiveSize(
  sourceWidth: number,
  sourceHeight: number,
  maxDimension: number,
): { readonly width: number; readonly height: number } {
  const longest = Math.max(sourceWidth, sourceHeight);
  if (longest <= 0) return { width: 0, height: 0 };

  const scale = Math.min(1, maxDimension / longest);
  return {
    width: Math.round(sourceWidth * scale),
    height: Math.round(sourceHeight * scale),
  };
}

function outputDir(distDir: string, gallerySlug: string): string {
  return resolve(distDir, 'assets', 'images', gallerySlug);
}

function variantFilename(photoBasename: string, width: number): string {
  return `${photoBasename}-${String(width)}w.webp`;
}

function thumbnailFilename(photoBasename: string): string {
  return `${photoBasename}-thumb.webp`;
}

/**
 * Web path of a generated image: the variant of the given width, or the
 * thumbnail. The single source of truth for image names, shared with the
 * image cache so a cached entry can be checked against the current naming
 * rules (ADR-013).
 */
export function imageWebPath(
  sourcePath: string,
  gallerySlug: string,
  size: number | 'thumb',
): string {
  // Named after the photo slug, not the source filename, so image URLs never
  // contain spaces, commas or umlauts (issue #4, ADR-019).
  const base = slugifyFilename(sourcePath);
  const file =
    size === 'thumb' ? thumbnailFilename(base) : variantFilename(base, size);
  return `/assets/images/${gallerySlug}/${file}`;
}

async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
}

/**
 * Remove any existing file at `path` before writing it. On case-insensitive
 * file systems (macOS, Windows), writing `l1005559-400w.webp` over an older
 * `L1005559-400w.webp` replaces the content but keeps the old spelling, which
 * then 404s on a case-sensitive web server and doesn't match the paths the
 * build references. Removing first makes the file get exactly this name.
 */
async function prepareOutput(path: string): Promise<string> {
  await rm(path, { force: true });
  return path;
}

export interface ProcessPhotoResult {
  readonly variants: readonly ImageVariant[];
  readonly thumbnailPath: string;
}

/** Throws an UnreadablePhotoError for a photo that can't be decoded. */
export async function processPhoto(
  sourcePath: string,
  gallerySlug: string,
  distDir: string,
  config: ImageConfig,
  onWarning: (message: Message) => void = () => undefined,
): Promise<ProcessPhotoResult> {
  try {
    return await writeImages(
      sourcePath,
      gallerySlug,
      distDir,
      config,
      onWarning,
    );
  } catch (error: unknown) {
    // Is it the photo, or something else, such as a full disk?
    try {
      await sharp(sourcePath).stats();
    } catch (cause: unknown) {
      throw new UnreadablePhotoError(sourcePath, cause);
    }
    throw error;
  }
}

async function writeImages(
  sourcePath: string,
  gallerySlug: string,
  distDir: string,
  config: ImageConfig,
  onWarning: (message: Message) => void,
): Promise<ProcessPhotoResult> {
  const outDir = outputDir(distDir, gallerySlug);
  await ensureDir(outDir);

  const image = sharp(sourcePath);
  const metadata = await image.metadata();
  const sourceWidth = metadata.width;
  const sourceHeight = metadata.height;

  // Apply the longest-side cap once, up front. Everything downstream works
  // from this effective size, so no individual variant can exceed the cap and
  // breakpoints keep their plain width semantics.
  const effective = effectiveSize(
    sourceWidth,
    sourceHeight,
    config.max_dimension,
  );
  const effectiveWidth = effective.width;

  const variants: ImageVariant[] = [];

  for (const breakpoint of config.breakpoints) {
    // Skip breakpoints larger than the (capped) source image
    if (breakpoint > effectiveWidth && effectiveWidth > 0) {
      continue;
    }

    const webPath = imageWebPath(sourcePath, gallerySlug, breakpoint);
    const outPath = await prepareOutput(resolve(distDir, webPath.slice(1)));

    const info = await sharp(sourcePath)
      .resize(breakpoint, undefined, { withoutEnlargement: true })
      .webp({ quality: config.webp_quality })
      .toFile(outPath);

    variants.push({ width: info.width, height: info.height, path: webPath });
  }

  // Emit the native (capped) variant whenever the breakpoints leave resolution
  // on the table. This also covers sources smaller than every breakpoint, which
  // would otherwise produce no variants at all and render as nothing.
  const maxGeneratedWidth =
    variants.length > 0 ? Math.max(...variants.map((v) => v.width)) : 0;

  if (maxGeneratedWidth === 0 && effectiveWidth > 0) {
    onWarning({
      kind: 'warning',
      text:
        `${basename(sourcePath)} is only ${String(sourceWidth)}x${String(sourceHeight)}, ` +
        `smaller than the smallest breakpoint (${String(Math.min(...config.breakpoints))}px).`,
      details: ['It will be served at its native size.'],
    });
  }

  if (effectiveWidth > maxGeneratedWidth) {
    const webPath = imageWebPath(sourcePath, gallerySlug, effectiveWidth);
    const outPath = await prepareOutput(resolve(distDir, webPath.slice(1)));

    const info = await sharp(sourcePath)
      .resize(effectiveWidth, undefined, { withoutEnlargement: true })
      .webp({ quality: config.webp_quality })
      .toFile(outPath);

    variants.push({ width: info.width, height: info.height, path: webPath });
  }

  // Generate thumbnail
  const thumbnailWebPath = imageWebPath(sourcePath, gallerySlug, 'thumb');
  const thumbPath = await prepareOutput(
    resolve(distDir, thumbnailWebPath.slice(1)),
  );

  await sharp(sourcePath)
    .resize(THUMBNAIL_WIDTH, undefined, { withoutEnlargement: true })
    .webp({ quality: config.webp_quality })
    .toFile(thumbPath);

  return { variants, thumbnailPath: thumbnailWebPath };
}
