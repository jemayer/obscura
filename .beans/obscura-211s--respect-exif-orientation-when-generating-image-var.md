---
# obscura-211s
title: Respect EXIF orientation when generating image variants
status: todo
type: bug
priority: normal
created_at: 2026-10-07T18:38:02Z
updated_at: 2026-12-28T15:54:46Z
---

`processPhoto()` (src/image-processing.ts) never auto-orients. Sharp only applies the EXIF orientation tag when asked, and the WebP outputs drop the tag. A JPEG whose pixels are stored landscape with orientation 6 (should display 400x600) comes out as 400x267, i.e. sideways. `effectiveSize()` also uses the unrotated `metadata.width/height`, so a tagged portrait photo gets the wrong size cap and breakpoint selection.

Affects files that rely on the tag instead of rotated pixels: JPEGs straight from a camera or phone, and possibly some viewer rotations. Normal Lightroom/Capture One/darktable exports rotate the pixels on export and are not affected, which is why this hasn't shown up in practice.

Found while validating an external code review (qwen3.6), 2026-10-07.

## Todo
- [ ] Auto-orient every sharp pipeline (e.g. `sharp(src, { autoOrient: true })` or `.rotate()`)
- [ ] Use orientation-aware dimensions for `effectiveSize()` and breakpoint skipping
- [ ] Bump `IMAGE_PIPELINE_VERSION` so cached images are regenerated
- [ ] Test fixtures: orientation 6 (90°, swaps dimensions) and 3 (180°), checking output dimensions and the native-variant width
- [ ] Check whether EXIF-derived dimensions elsewhere (exif.ts, templates' width/height attrs) need the same treatment

## Findings (2026-12-21)

**Real-world impact:** checked the photos of the maintainer's real site (read-only): 308 without an orientation tag, 12 with orientation 1 (upright). None is affected today.

**Rebuild after the fix: two ways to invalidate the image cache.**

1. **Bump `IMAGE_PIPELINE_VERSION`** (as the todo says). It is part of every cache key (`computeParamsHash` in `src/image-cache.ts`), so the next normal `npm run build` regenerates every photo; no `build:clean` needed. Simple, but every existing site pays a full regeneration, though upright photos come out the same.
2. **Invalidate only oriented photos:** add the orientation to the cache key only when the tag says the photo must be turned (≠ 1). Upright photos keep their cached images; only turned ones regenerate, once. A little more cache code, plus a test that an upright photo is not regenerated. Release notes could then say "no rebuild needed".

Leaning towards option 2. Undecided; the maintainer wants to think about it.

**Check first:** whether auto-orienting changes the output for photos tagged orientation 1 (e.g. byte-identical WebP or not). If the output is identical, option 2 treats orientation 1 like no tag. If it differs, photos tagged 1 must regenerate as well, and option 2 keys on any orientation tag, not just ≠ 1.

**Docs:** when this is fixed, remove the note about upright photos in `docs/content-model.md`, "Supported Image Formats".
