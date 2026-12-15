---
# obscura-211s
title: Respect EXIF orientation when generating image variants
status: todo
type: bug
priority: normal
created_at: 2026-10-07T18:38:02Z
updated_at: 2026-10-07T18:38:02Z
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
