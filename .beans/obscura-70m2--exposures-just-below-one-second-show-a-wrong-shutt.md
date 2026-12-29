---
# obscura-70m2
title: Exposures just below one second show a wrong shutter speed
status: todo
type: bug
created_at: 2026-12-29T16:14:52Z
updated_at: 2026-12-29T16:14:52Z
---

## Problem

`formatShutterSpeed` (src/exif.ts) turns every exposure below one second into `1/N` with a whole N. Cameras also offer times that are no such fraction: 0.8 s becomes `1/1`, 0.6 s `1/2` and 0.4 s `1/3`. Found by reading the code while fixing obscura-yai2.

Generated sidecars already contain these values, and `1/2` or `1/3` can also be right, so existing ones cannot be corrected on reading.

## Todo

- [ ] Reproduce with 0.8 s, 0.6 s and 0.4 s
- [ ] Decide on the format (for example `0.8`, shown as "0.8s") and from which time on; 1/3 and 1/2 must stay
- [ ] Tests; check docs/content-model.md
