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
  IMAGE_PIPELINE_VERSION,
} from './image-processing.js';
import type { ProcessPhotoResult } from './image-processing.js';
import type { BuildEventSink } from './build-events.js';
import type { Message } from './messages.js';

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
  onWarning?: (message: Message) => void,
): Promise<CachedProcessResult> {
  const fileHash = await computeFileHash(sourcePath);
  const paramsHash = computeParamsHash(config);
  const cacheKey = computeCacheKey(fileHash, paramsHash);

  const cached = manifest.entries[photoSlug];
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
    onWarning,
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
  emit: BuildEventSink = () => undefined,
): Promise<Map<string, ProcessPhotoResult>> {
  const manifest = await loadCacheManifest(projectDir);
  const results = new Map<string, ProcessPhotoResult>();
  // Only photos in this build: entries of deleted or renamed photos are
  // dropped instead of being carried forward forever.
  const newEntries: Record<string, CacheEntry> = {};
  let cacheHits = 0;
  let renamedPhotos = 0;
  // Each folder is listed once, when a cached entry first needs it. Files
  // written later in this run belong to cache misses, which are never looked
  // up again, so a listing can't go stale for the entries that use it.
  const listings: DirListings = new Map();

  const warn = (message: Message): void => {
    emit({ type: 'message', message });
  };
  for (const [i, photo] of photos.entries()) {
    const { result, fromCache, renamed } = await processPhotoWithCache(
      photo.sourcePath,
      photo.slug,
      photo.gallerySlug,
      distDir,
      config,
      manifest,
      listings,
      warn,
    );

    results.set(photo.slug, result);
    emit({
      type: 'photo',
      index: i + 1,
      total: photos.length,
      slug: photo.slug,
      fromCache,
    });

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
    emit({
      type: 'message',
      message: {
        kind: 'status',
        text: `Image cache: ${String(cacheHits)}/${String(total)} photos skipped (unchanged)`,
      },
    });
  }
  if (renamedPhotos > 0) {
    emit({
      type: 'message',
      message: {
        kind: 'status',
        text: `Image cache: renamed the images of ${String(renamedPhotos)} photo${renamedPhotos === 1 ? '' : 's'} to the current naming scheme (no re-encoding)`,
      },
    });
  }

  return results;
}
