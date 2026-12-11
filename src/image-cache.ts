import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename, dirname, resolve } from 'node:path';
import type { ImageConfig, ImageVariant } from './types.js';
import { processPhoto, IMAGE_PIPELINE_VERSION } from './image-processing.js';
import type { ProcessPhotoResult } from './image-processing.js';

const CACHE_DIR = '.cache';
const CACHE_FILENAME = 'image-cache.json';

interface CacheEntry {
  readonly hash: string;
  readonly variants: readonly ImageVariant[];
  readonly thumbnailPath: string;
}

interface CacheManifest {
  readonly entries: Record<string, CacheEntry>;
}

function emptyCacheManifest(): CacheManifest {
  return { entries: {} };
}

async function loadCacheManifest(projectDir: string): Promise<CacheManifest> {
  const cachePath = resolve(projectDir, CACHE_DIR, CACHE_FILENAME);
  try {
    const content = await readFile(cachePath, 'utf-8');
    const parsed: unknown = JSON.parse(content);
    if (typeof parsed === 'object' && parsed !== null && 'entries' in parsed) {
      return parsed as CacheManifest;
    }
    return emptyCacheManifest();
  } catch {
    return emptyCacheManifest();
  }
}

async function saveCacheManifest(
  projectDir: string,
  manifest: CacheManifest,
): Promise<void> {
  const cacheDir = resolve(projectDir, CACHE_DIR);
  await mkdir(cacheDir, { recursive: true });
  const cachePath = resolve(cacheDir, CACHE_FILENAME);
  await writeFile(cachePath, JSON.stringify(manifest, null, 2), 'utf-8');
}

async function computeFileHash(filePath: string): Promise<string> {
  const content = await readFile(filePath);
  return createHash('sha256').update(content).digest('hex');
}

function computeParamsHash(config: ImageConfig): string {
  const params = JSON.stringify({
    // The pipeline version is part of the key so that changes to the image
    // processing code invalidate the cache, not just changes to config.
    pipeline: IMAGE_PIPELINE_VERSION,
    breakpoints: config.breakpoints,
    webp_quality: config.webp_quality,
    max_dimension: config.max_dimension,
  });
  return createHash('sha256').update(params).digest('hex');
}

function computeCacheKey(fileHash: string, paramsHash: string): string {
  return `${fileHash}:${paramsHash}`;
}

/** Folder → exact file names in it, listed once per build. */
type DirListings = Map<string, Promise<ReadonlySet<string>>>;

async function listDir(
  dir: string,
  listings: DirListings,
): Promise<ReadonlySet<string>> {
  let listing = listings.get(dir);
  if (!listing) {
    listing = readdir(dir).then(
      (names) => new Set(names),
      () => new Set<string>(),
    );
    listings.set(dir, listing);
  }
  return listing;
}

/**
 * True if every output file exists with its exact name. `access()` is not
 * enough: on case-insensitive file systems it also finds `L1005559-400w.webp`
 * for `l1005559-400w.webp`, and such a file must be rewritten under the exact
 * name the pages reference.
 */
async function outputFilesExist(
  distDir: string,
  entry: CacheEntry,
  listings: DirListings,
): Promise<boolean> {
  for (const webPath of [
    ...entry.variants.map((v) => v.path),
    entry.thumbnailPath,
  ]) {
    const file = resolve(distDir, webPath.replace(/^\//, ''));
    const names = await listDir(dirname(file), listings);
    if (!names.has(basename(file))) return false;
  }
  return true;
}

export interface CachedProcessResult {
  readonly result: ProcessPhotoResult;
  readonly fromCache: boolean;
}

export async function processPhotoWithCache(
  sourcePath: string,
  photoSlug: string,
  gallerySlug: string,
  distDir: string,
  config: ImageConfig,
  manifest: CacheManifest,
  listings: DirListings = new Map(),
): Promise<CachedProcessResult> {
  const fileHash = await computeFileHash(sourcePath);
  const paramsHash = computeParamsHash(config);
  const cacheKey = computeCacheKey(fileHash, paramsHash);

  const cached = manifest.entries[photoSlug];
  if (
    cached &&
    cached.hash === cacheKey &&
    (await outputFilesExist(distDir, cached, listings))
  ) {
    return {
      result: {
        variants: cached.variants,
        thumbnailPath: cached.thumbnailPath,
      },
      fromCache: true,
    };
  }

  const result = await processPhoto(sourcePath, gallerySlug, distDir, config);

  return { result, fromCache: false };
}

export async function processAllPhotosWithCache(
  photos: readonly {
    readonly slug: string;
    readonly gallerySlug: string;
    readonly sourcePath: string;
  }[],
  projectDir: string,
  distDir: string,
  config: ImageConfig,
): Promise<Map<string, ProcessPhotoResult>> {
  const manifest = await loadCacheManifest(projectDir);
  const results = new Map<string, ProcessPhotoResult>();
  // Only photos in this build: entries of deleted or renamed photos are
  // dropped instead of being carried forward forever.
  const newEntries: Record<string, CacheEntry> = {};
  let cacheHits = 0;
  // Each folder is listed once, when a cached entry first needs it. Files
  // written later in this run belong to cache misses, which are never looked
  // up again, so a listing can't go stale for the entries that use it.
  const listings: DirListings = new Map();

  for (const photo of photos) {
    const { result, fromCache } = await processPhotoWithCache(
      photo.sourcePath,
      photo.slug,
      photo.gallerySlug,
      distDir,
      config,
      manifest,
      listings,
    );

    results.set(photo.slug, result);

    const cachedEntry = manifest.entries[photo.slug];
    if (fromCache && cachedEntry) {
      cacheHits++;
      newEntries[photo.slug] = cachedEntry;
    } else {
      const fileHash = await computeFileHash(photo.sourcePath);
      const paramsHash = computeParamsHash(config);
      newEntries[photo.slug] = {
        hash: computeCacheKey(fileHash, paramsHash),
        variants: result.variants,
        thumbnailPath: result.thumbnailPath,
      };
    }
  }

  const newManifest: CacheManifest = { entries: newEntries };
  await saveCacheManifest(projectDir, newManifest);

  if (cacheHits > 0) {
    const total = photos.length;
    console.log(
      `Image cache: ${String(cacheHits)}/${String(total)} photos skipped (unchanged)`,
    );
  }

  return results;
}
