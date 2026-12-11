# ADR-013: Content-Hash Image Cache for Incremental Builds

- **Date:** 2026-02-27
- **Status:** Accepted
- **Updated:** 2026-09-04

## Context

The image pipeline is the slowest part of the build. Each photo is resized to multiple breakpoints and converted to WebP — processing a single high-resolution image takes hundreds of milliseconds, and a portfolio of 100+ photos means minutes per full build.

During development and content authoring, most builds change only one or two photos (or none at all — just Markdown or templates). Reprocessing unchanged images on every build wastes time and makes the development feedback loop painfully slow.

## Decision

Implement a content-hash image cache. Before processing a photo, compute a hash of the source file's contents and the processing parameters (breakpoints, quality, `max_dimension`) together with a pipeline version constant. If the hash matches a previous build, skip processing and reuse the existing output.

The cache manifest is stored at `.cache/image-cache.json` (gitignored). It maps `<photo-slug>` to a cache key (`SHA256(file):SHA256(params)`) and the resulting output variants. The processed image files themselves are preserved in `dist/assets/images/` across builds — the build cleans HTML, theme assets, and vendor files from `dist/` but leaves the images directory intact.

On a cache hit, the system verifies that the output files actually exist on disk before skipping processing. If files are missing (e.g. after a manual partial clean), it falls back to re-processing.

## Pipeline Versioning

The params hash covers configuration, but configuration is only half of what
determines the output — the other half is the image-processing code itself.
A change to `src/image-processing.ts` that alters the variants a given source
produces leaves both hashes untouched, so `npm run build` would serve every
photo from cache, `outputFilesExist` would pass (the old variants are still on
disk), and the build would report success while emitting stale output. It fails
quietly, which is the worst way to fail.

`IMAGE_PIPELINE_VERSION` in `src/image-processing.ts` is therefore part of the
params hash. **Bump it in the same commit as any change to the pipeline that
changes its output.** Users then pick the change up on their next ordinary
build rather than needing to know that `build:clean` was required.

Invalidating a cache entry doesn't delete files by itself; the pruning step
described in the addendum below removes variants that are no longer produced.

## Clean Build Escape Hatch

When caching produces inconsistent results, a full clean build can be triggered with:

```bash
npm run build:clean   # or: npm run build -- --clean
npm run dev:clean     # or: npm run dev -- --clean
```

This wipes both `dist/` and `.cache/` entirely, forcing all images to be re-processed from scratch.

## Consequences

- Incremental builds only process new or modified photos — typical rebuild time drops from ~13s to ~200ms (for 31 photos)
- The cache is invalidated automatically when processing parameters change (e.g. adding a breakpoint, changing WebP quality, or adjusting `max_dimension`) and when `IMAGE_PIPELINE_VERSION` is bumped
- Superseded variant files are removed by the next incremental build (see the addendum below)
- The cache manifest lives in `.cache/` (outside `dist/`) so it survives normal builds; use `--clean` to force a full rebuild
- No external cache service or database — just a JSON file
- Adds modest complexity to the image pipeline (hash computation, cache lookup, output file verification, cache write) but the DX improvement is significant

## Addendum (2026-12-11): Removing orphaned images

Originally, incremental builds kept everything in `dist/assets/images/` and the
manifest carried every entry forward forever. Images of deleted, renamed or
moved photos (and of galleries removed from the config) therefore stayed in
`dist/` and were deployed again, even with `rsync --delete`. ADR-019 made this
urgent: naming image files after the photo slug renamed most image files once.

Now:

- The manifest only keeps entries for photos in the current build.
- After images and logos are written, the build deletes every file under
  `dist/assets/images/` that **this build** did not produce, and removes
  folders left empty (`src/image-prune.ts`). Deciding by this build's output,
  not the old manifest, also catches files the manifest never knew about, such
  as leftovers from older Obscura versions.
- Every removal is logged, grouped by photo; nothing is printed when nothing
  was removed.

**Case-insensitive file systems** (macOS, Windows) need care, found on a real
site right after ADR-019 renamed most image files: writing `l1005559-400w.webp`
over an existing `L1005559-400w.webp` keeps the old spelling. Three rules
together make this safe:

- Every image is written to a path that was removed first, so the file gets
  exactly the name the pages reference.
- A cache entry only counts if its files exist under their *exact* names
  (`access()` would also find the wrong-case file).
- Pruning never deletes a file that is one of this build's produced files
  under another spelling (same inode).

**Naming changes rename instead of re-encoding.** ADR-019 changed how image
files are named and bumped `IMAGE_PIPELINE_VERSION`, which invalidated every
cache entry: a real site re-encoded all 320 photos (~3½ minutes), although only
27 names changed and no pixels at all. Now a cache entry whose hash matches but
whose stored paths differ from what `imageWebPath()` produces today is served
by **renaming** its files (through a temporary name, so case-only renames work
on case-insensitive file systems) and updating the manifest; it is re-encoded
only if a file is missing. `IMAGE_PIPELINE_VERSION` is reserved for changes to
the pixels: sizes, quality, encoder settings.

`dist/assets/images/` is therefore fully owned by the build: files put there by
hand are removed. `build:clean` remains useful only to force re-encoding.
