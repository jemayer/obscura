import {
  readFile,
  writeFile,
  mkdir,
  readdir,
  rename,
  rm,
} from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename, dirname, resolve } from 'node:path';
import type { ImageConfig, ImageVariant } from './types.js';
import {
  imageWebPath,
  processPhoto,
  loadWatermark,
  IMAGE_PIPELINE_VERSION,
} from './image-processing.js';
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

function computeParamsHash(
  config: ImageConfig,
  watermark: Buffer | undefined,
): string {
  const params = JSON.stringify({
    // The pipeline version is part of the key so that changes to the image
    // processing code invalidate the cache, not just changes to config.
    pipeline: IMAGE_PIPELINE_VERSION,
    breakpoints: config.breakpoints,
    webp_quality: config.webp_quality,
    max_dimension: config.max_dimension,
    watermark: watermark && {
      hash: createHash('sha256').update(watermark).digest('hex'),
      size: config.watermark_size,
      inset: config.watermark_inset,
      opacity: config.watermark_opacity,
    },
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

/** The cached entry with its paths as the current naming rules produce them. */
function withCurrentNames(
  entry: CacheEntry,
  sourcePath: string,
  gallerySlug: string,
): CacheEntry {
  return {
    hash: entry.hash,
    variants: entry.variants.map((v) => ({
      ...v,
      path: imageWebPath(sourcePath, gallerySlug, v.width),
    })),
    thumbnailPath: imageWebPath(sourcePath, gallerySlug, 'thumb'),
  };
}

function outputPaths(entry: CacheEntry): string[] {
  return [...entry.variants.map((v) => v.path), entry.thumbnailPath];
}

/**
 * Rename cached files from their stored names to the current ones. Goes
 * through a temporary name, so case-only renames (`L1005559-400w.webp` →
 * `l1005559-400w.webp`) work on case-insensitive file systems too, and any
 * stray file already at the target name is replaced.
 */
async function renameOutputs(
  distDir: string,
  from: CacheEntry,
  to: CacheEntry,
): Promise<void> {
  const targets = outputPaths(to);
  for (const [i, oldWebPath] of outputPaths(from).entries()) {
    const newWebPath = targets[i];
    if (newWebPath === undefined || newWebPath === oldWebPath) continue;
    const oldFile = resolve(distDir, oldWebPath.replace(/^\//, ''));
    const newFile = resolve(distDir, newWebPath.replace(/^\//, ''));
    const tmpFile = `${newFile}.renaming`;
    await mkdir(dirname(newFile), { recursive: true });
    await rename(oldFile, tmpFile);
    await rm(newFile, { force: true });
    await rename(tmpFile, newFile);
  }
}

export interface CachedProcessResult {
  readonly result: ProcessPhotoResult;
  readonly fromCache: boolean;
  /** Served from cache after renaming its files to the current naming rules. */
  readonly renamed: boolean;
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
  const watermark = await loadWatermark(config);
  const cacheKey = computeCacheKey(
    await computeFileHash(sourcePath),
    computeParamsHash(config, watermark),
  );
  return processCachedPhoto(
    sourcePath,
    gallerySlug,
    distDir,
    config,
    watermark,
    cacheKey,
    manifest.entries[photoSlug],
    listings,
  );
}

async function processCachedPhoto(
  sourcePath: string,
  gallerySlug: string,
  distDir: string,
  config: ImageConfig,
  watermark: Buffer | undefined,
  cacheKey: string,
  cached: CacheEntry | undefined,
  listings: DirListings,
): Promise<CachedProcessResult> {
  if (cached && cached.hash === cacheKey) {
    // Same pixels. If only the naming rules changed since the entry was
    // written, rename the files instead of re-encoding them (ADR-013).
    const current = withCurrentNames(cached, sourcePath, gallerySlug);
    const result = {
      variants: current.variants,
      thumbnailPath: current.thumbnailPath,
    };
    if (await outputFilesExist(distDir, current, listings)) {
      return { result, fromCache: true, renamed: false };
    }
    const namesChanged = outputPaths(current).some(
      (path, i) => path !== outputPaths(cached)[i],
    );
    if (namesChanged && (await outputFilesExist(distDir, cached, listings))) {
      await renameOutputs(distDir, cached, current);
      return { result, fromCache: true, renamed: true };
    }
  }

  const result = await processPhoto(
    sourcePath,
    gallerySlug,
    distDir,
    config,
    watermark,
  );

  return { result, fromCache: false, renamed: false };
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
  const watermark = await loadWatermark(config);
  const paramsHash = computeParamsHash(config, watermark);
  let cacheHits = 0;
  let renamedPhotos = 0;
  // Each folder is listed once, when a cached entry first needs it. Files
  // written later in this run belong to cache misses, which are never looked
  // up again, so a listing can't go stale for the entries that use it.
  const listings: DirListings = new Map();

  for (const photo of photos) {
    const cacheKey = computeCacheKey(
      await computeFileHash(photo.sourcePath),
      paramsHash,
    );
    const { result, fromCache, renamed } = await processCachedPhoto(
      photo.sourcePath,
      photo.gallerySlug,
      distDir,
      config,
      watermark,
      cacheKey,
      manifest.entries[photo.slug],
      listings,
    );

    results.set(photo.slug, result);

    const cachedEntry = manifest.entries[photo.slug];
    if (fromCache && cachedEntry) {
      cacheHits++;
      if (renamed) renamedPhotos++;
      newEntries[photo.slug] = {
        hash: cachedEntry.hash,
        variants: result.variants,
        thumbnailPath: result.thumbnailPath,
      };
    } else {
      newEntries[photo.slug] = {
        hash: cacheKey,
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
  if (renamedPhotos > 0) {
    console.log(
      `Image cache: renamed the images of ${String(renamedPhotos)} photo${renamedPhotos === 1 ? '' : 's'} to the current naming scheme (no re-encoding)`,
    );
  }

  return results;
}
