---
# obscura-skop
title: Build fails on OS junk files in gallery folders (Thumbs.db, desktop.ini)
status: completed
type: bug
priority: normal
created_at: 2026-12-11T19:43:59Z
updated_at: 2026-12-21T21:23:44Z
---

Found while adding tests for image validation (obscura-i7mm), 2026-12-11.

`validateGalleryFormats()` in `src/image-validation.ts` treats every file that isn't hidden, YAML, Markdown, or extensionless as an image, and throws `UnsupportedImageFormatError` for any extension it doesn't know. So `Thumbs.db` (created automatically by Windows Explorer in picture folders) or `desktop.ini` fails the whole build with "Unsupported image format". `.DS_Store` is fine only because it starts with a dot.

The error policy (CLAUDE.md) makes unsupported **image** formats a hard error, which should stay: a `.heic` or `.CR2` must keep failing. The problem is that non-image files are treated as images.

## Todo
- [x] Decide the rule: ignore a known list of OS/editor files (`Thumbs.db`, `desktop.ini`, `*.tmp`, `~$*`, …), or only hard-fail on known *image* extensions (heic, raw formats, gif, avif, …) and warn-and-skip everything else
- [x] Implement in `src/image-validation.ts`; keep `.heic` / `.CR2` / `.NEF` as hard errors (tests in `test/image-validation.test.ts` already cover them)
- [x] Tests: `Thumbs.db` and `desktop.ini` don't fail the build; a real unsupported image still does
- [x] Docs: content-model mentions which files in gallery folders are ignored

## Summary of Changes

- Rule: only image formats are checked. Supported ones pass; a list of known unreadable image formats (HEIC/HEIF, AVIF, JXL, JP2, GIF, BMP, PSD/PSB, camera RAW incl. DNG) fails the build as before. Every other file is ignored, silently, as gallery loading and sidecar generation already did (they only pick up supported photos). No warning: Thumbs.db or Lightroom .xmp files would warn on every build.
- Tests: Thumbs.db, desktop.ini, .xmp, .txt, ~$ and .tmp files pass; DNG, ARW and PSD added to the rejected list.
- Docs: content-model (which files fail, which are ignored), cli.md error table. Changelog.
