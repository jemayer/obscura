---
# obscura-70m2
title: Exposures just below one second show a wrong shutter speed
status: completed
type: bug
priority: normal
created_at: 2026-12-29T16:14:52Z
updated_at: 2026-12-29T16:30:08Z
---

## Problem

`formatShutterSpeed` (src/exif.ts) turns every exposure below one second into `1/N` with a whole N. Cameras also offer times that are no such fraction: 0.8 s becomes `1/1`, 0.6 s `1/2` and 0.4 s `1/3`. Found by reading the code while fixing obscura-yai2.

Generated sidecars already contain these values, and `1/2` or `1/3` can also be right, so existing ones cannot be corrected on reading.

## Todo

- [x] Reproduce with 0.8 s, 0.6 s and 0.4 s
- [x] Decide on the format (for example `0.8`, shown as "0.8s") and from which time on; 1/3 and 1/2 must stay
- [x] Tests; check docs/content-model.md

## Summary of Changes

- Reproduced: 0.8 s became `1/1`, 0.6 s `1/2`, 0.4 s `1/3`.
- `formatShutterSpeed` keeps `1/N` up to 1/4 s, and above that only where it is the same time to 2 decimals (1/2, 1/3). Everything else is in seconds: `0.8`, shown as "0.8s". 0.3 s is now `0.3`, not `1/3`.
- Existing sidecars are not changed; content-model.md says which values may be wrong.
- Docs: content-model.md, theming.md, addendum to ADR-023.
- Follow-up: obscura-3hqv (exposure time 0 becomes `1/Infinity`).
