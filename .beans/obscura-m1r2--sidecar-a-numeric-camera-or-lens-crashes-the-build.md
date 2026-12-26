---
# obscura-m1r2
title: 'Sidecar: a numeric camera or lens crashes the build'
status: completed
type: bug
priority: normal
created_at: 2026-12-26T15:42:50Z
updated_at: 2026-12-26T15:56:15Z
---

## Problem

A sidecar with a YAML number for `lens` or `camera` (`lens: 50`, `camera: 5`) crashes the build: `loadAndMergeMetadata` passes the number to `tidyLens`/`tidyCamera` (src/camera-names.ts), which call string methods. Reproduced 2026-12-26: `TypeError: lens.replace is not a function`.

`nonEmpty` in src/metadata.ts only checks for `undefined` and `''`. Related: `lens: "   "` (only spaces) counts as filled in (no EXIF warning) but shows no lens.

Found in the final review of obscura-rb31.

## Todo

- [x] Decide: turn numbers into text (`50` → "50") or ignore them with a warning
- [x] Treat whitespace-only values as missing
- [x] Test: sidecar with `lens: 50` and `camera: 5` builds
- [x] Check the other text fields of the sidecar (title, location, caption) for the same problem

## Summary of Changes

- Decision (maintainer): numbers become text silently, no warning. `camera`, `lens`, `shutter_speed` and `license` now go through the same conversion as title, location, caption, photographer and tags (obscura-c51x): `lens: 50` shows "50" instead of crashing the build.
- Values of only spaces count as missing for camera, lens, shutter speed, license and photographer: EXIF or the site default fills in. Side effect: `photographer: " "` no longer hides the default (use `photo_display_fields` for that).
- Lists and maps (`lens: [a, b]`) are ignored instead of crashing.
- Other text fields: already handled by c51x; the build reads sidecars only in src/metadata.ts. The sidecar editor shows numbers as empty fields: out of scope, not a crash.
- Tests in test/metadata.test.ts, including a build with `camera: 5` and `lens: 50` that shows both on the photo page. Docs: docs/content-model.md.
