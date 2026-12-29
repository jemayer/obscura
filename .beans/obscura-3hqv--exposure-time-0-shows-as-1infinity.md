---
# obscura-3hqv
title: Exposure time 0 shows as 1/Infinity
status: completed
type: bug
priority: normal
created_at: 2026-12-29T16:29:29Z
updated_at: 2026-12-29T16:45:29Z
---

## Problem

A photo whose EXIF exposure time is 0 (unknown, written by some software) gets `shutter_speed: 1/Infinity` in its generated sidecar: `formatShutterSpeed` (src/exif.ts) divides by zero. Reproduced with ExposureTime 0/1 in a scratch build while fixing obscura-70m2; older than that fix.

## Todo

- [x] Treat an exposure time that isn't a positive number as missing
- [x] Decide what happens to existing sidecars with `1/Infinity`
- [x] Tests

## Summary of Changes

- `formatShutterSpeed` returns nothing for an exposure time that isn't a positive number (EXIF 0/1, 0/0, 1/0), so new sidecars leave the field empty.
- Existing sidecars: decided to read `1/Infinity`, `1/NaN` and `Infinitys` as empty, without a warning. Nobody types them, so this is safe; the files are not changed.
- Docs: content-model.md, addendum to ADR-023.
