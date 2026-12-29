---
# obscura-0fku
title: Read GPS coordinates from photos, if switched on in site.yaml
status: completed
type: bug
priority: normal
created_at: 2026-12-29T16:53:42Z
updated_at: 2026-12-29T18:58:50Z
blocked_by:
    - obscura-ea52
---

## Problem

Obscura doesn't read GPS coordinates from photos: `gps_lat` and `gps_lon` stay empty in generated sidecars. The docs claimed otherwise until ADR-024. It was a bug in how exifr was used; since the switch to ExifReader (obscura-ea52) they are left out on purpose, until this setting exists.

Writing them has a side effect: sidecars then contain where a photo was taken, and many people keep those files in a public repo.

## Decision (2026-12-29)

Read GPS from the photo and write it into the sidecar, if a global setting in `site.yaml` switches it on. Nothing more for now: Obscura doesn't use or show the coordinates.

- **Off by default:** no sidecar has contained coordinates so far, and an update must not start writing them unasked.
- **Only new sidecars:** existing ones are not changed (ADR-010).
- **Coordinates typed into a sidecar** are read as before, whatever the setting says.
- **How:** add the `gps` group to `includeTags` in `readExif` (src/exif.ts); ExifReader then returns `gps.Latitude` and `gps.Longitude`, decimal and negative for S and W. Tried on a real site: 16 of 319 photos have coordinates.

## Todo

- [x] Name the setting: `read_gps_from_files`
- [x] When it is off, coordinates from EXIF go nowhere, not into `photo.metadata` for themes either
- [x] Leave out broken values (NaN, Infinity); 0 is a valid coordinate, but 0/0 together is not a position
- [x] Test `readExif` with a real file, for all four hemispheres, and the build with the setting on, off and missing
- [x] Docs: configuration.md, content-model.md ("Location Data (GPS)" says that GPS is not read), updating.md, comments in the example `site.yaml`; if `recover` can't restore the setting, src/recover/report.ts and cli.md
- [x] Test "does not take over GPS positions" in test/exif.test.ts: adapt it to the setting
- [x] ADR-024 already says that the setting is off by default; add an addendum with its name and scope

## Summary of Changes

- `read_gps_from_files` in `site.yaml`, off by default. Anything but `true` or `false` counts as `false`, with a warning.
- Only creating a sidecar (build, sidecar editor) reads coordinates. Gallery loading never does, so existing sidecars with empty fields, or deleted coordinates, stay without them, in `photo.metadata` too.
- A position counts only if both values are there and within range; 0/0, which some cameras write without a fix, is left out. Rounded to 6 decimals.
- Tried on a copy of a real site: 16 of 319 new sidecars get coordinates, existing ones stay identical, and no coordinates appear in the built site.
