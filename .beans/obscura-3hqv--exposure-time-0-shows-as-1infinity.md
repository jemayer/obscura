---
# obscura-3hqv
title: Exposure time 0 shows as 1/Infinity
status: todo
type: bug
created_at: 2026-12-29T16:29:29Z
updated_at: 2026-12-29T16:29:29Z
---

## Problem

A photo whose EXIF exposure time is 0 (unknown, written by some software) gets `shutter_speed: 1/Infinity` in its generated sidecar: `formatShutterSpeed` (src/exif.ts) divides by zero. Reproduced with ExposureTime 0/1 in a scratch build while fixing obscura-70m2; older than that fix.

## Todo

- [ ] Treat an exposure time that isn't a positive number as missing
- [ ] Decide what happens to existing sidecars with `1/Infinity`
- [ ] Tests
