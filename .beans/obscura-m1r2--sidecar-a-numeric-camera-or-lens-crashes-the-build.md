---
# obscura-m1r2
title: 'Sidecar: a numeric camera or lens crashes the build'
status: todo
type: bug
created_at: 2026-12-26T15:42:50Z
updated_at: 2026-12-26T15:42:50Z
---

## Problem

A sidecar with a YAML number for `lens` or `camera` (`lens: 50`, `camera: 5`) crashes the build: `loadAndMergeMetadata` passes the number to `tidyLens`/`tidyCamera` (src/camera-names.ts), which call string methods. Reproduced 2026-12-26: `TypeError: lens.replace is not a function`.

`nonEmpty` in src/metadata.ts only checks for `undefined` and `''`. Related: `lens: "   "` (only spaces) counts as filled in (no EXIF warning) but shows no lens.

Found in the final review of obscura-rb31.

## Todo

- [ ] Decide: turn numbers into text (`50` → "50") or ignore them with a warning
- [ ] Treat whitespace-only values as missing
- [ ] Test: sidecar with `lens: 50` and `camera: 5` builds
- [ ] Check the other text fields of the sidecar (title, location, caption) for the same problem
