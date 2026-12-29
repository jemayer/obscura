---
# obscura-0fku
title: Read GPS coordinates from photos, if switched on in site.yaml
status: todo
type: bug
priority: normal
created_at: 2026-12-29T16:53:42Z
updated_at: 2026-12-29T17:34:31Z
blocked_by:
    - obscura-ea52
---

## Problem

`readExif` (src/exif.ts) never returns `gps_lat` and `gps_lon`. docs/content-model.md says the build copies them into the generated sidecar, but it stays empty. Found while fixing obscura-x9iw; reproduced in a scratch build with a photo at 52.5 N, 13.4 E.

Cause: `EXIF_PICK_FIELDS` has `latitude` and `longitude`, which exifr calculates itself. With `pick`, it only does so if the raw tags `GPSLatitude`, `GPSLatitudeRef`, `GPSLongitude` and `GPSLongitudeRef` are picked too (tested: then it works, southern latitude included).

A fix has a side effect: new sidecars would then contain the coordinates of where a photo was taken, and many people keep those files in a public repo.

## Decision (2026-12-29)

Read GPS from the photo and write it into the sidecar, if a global setting in `site.yaml` switches it on. Nothing more for now: Obscura doesn't use or show the coordinates.

- **Off by default:** no sidecar has contained coordinates so far, and an update must not start writing them unasked.
- **Only new sidecars:** existing ones are not changed (ADR-010).
- **Coordinates typed into a sidecar** are read as before, whatever the setting says.
- **Built with ExifReader** (obscura-ea52), not in exifr first: it returns finished decimal coordinates.

## Todo

- [ ] Name the setting (for example `read_gps`)
- [ ] When it is off, coordinates from EXIF go nowhere, not into `photo.metadata` for themes either
- [ ] Leave out broken values (NaN, Infinity); 0 is a valid coordinate
- [ ] Test `readExif` with a real file, for all four hemispheres, and the build with the setting on, off and missing
- [ ] Docs: configuration.md, content-model.md ("Location Data (GPS)" says that GPS is not read), updating.md, comments in the example `site.yaml`; if `recover` can't restore the setting, src/recover/report.ts and cli.md
- [ ] Record the decision in an ADR, on its own or in the one for ExifReader
