---
# obscura-0fku
title: GPS coordinates are never read from photos
status: todo
type: bug
created_at: 2026-12-29T16:53:42Z
updated_at: 2026-12-29T16:53:42Z
---

## Problem

`readExif` (src/exif.ts) never returns `gps_lat` and `gps_lon`. docs/content-model.md says the build copies them into the generated sidecar, but it stays empty. Found while fixing obscura-x9iw; reproduced in a scratch build with a photo at 52.5 N, 13.4 E.

Cause: `EXIF_PICK_FIELDS` has `latitude` and `longitude`, which exifr calculates itself. With `pick`, it only does so if the raw tags `GPSLatitude`, `GPSLatitudeRef`, `GPSLongitude` and `GPSLongitudeRef` are picked too (tested: then it works, southern latitude included).

A fix has a side effect: new sidecars would then contain the coordinates of where a photo was taken, and many people keep those files in a public repo.

## Todo

- [ ] Decide: read GPS as documented, or drop it and correct the docs?
- [ ] If read: leave out broken values (exifr returns NaN and Infinity for them); 0 is a valid coordinate
- [ ] Test readExif with a real file, for all four hemispheres
- [ ] Check docs/content-model.md, "Location Data (GPS)"; related: obscura-ea52 (new EXIF library), obscura-i3zq (reverse geocoding)
