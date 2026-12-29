---
# obscura-ea52
title: Replace exifr with ExifReader
status: in-progress
type: bug
priority: normal
created_at: 2026-08-31T16:48:14Z
updated_at: 2026-12-29T18:00:24Z
---

Replace the unmaintained `exifr` (7.1.3, last release and last commit August 2021) with [ExifReader](https://github.com/mattiasw/ExifReader) (npm: `exifreader`, not to be confused with `exif-reader`).

Our workaround for exifr's broken file reader ([[obscura-ia6l]]) is stable, so this isn't urgent, but it should also fix two bugs: WebP photos are reported as corrupt (found by Eastern-Dream in PR #3), and GPS is never read ([[obscura-0fku]]).

## Why ExifReader

Compared on 2026-12-29:

- **ExifReader** 4.60.1: released 2026-12-28, 60 releases in two years, about 507,000 downloads a week, MPL-2.0. Reads EXIF, IPTC and XMP. No dependencies except `@xmldom/xmldom` (optional, for XMP in Node). Mostly one maintainer.
- **exif-reader** 2.0.3, the earlier choice of this ticket: December 2025, no commits since, EXIF only. Returns finished `Date` objects, a risk for ADR-017 (its issue 39).
- **exiftool-vendored** 39.6.0: very active and most complete, but bundles ExifTool; too heavy for a site generator.
- **Forks of exifr:** about 50 downloads a week.

Tried in a scratch folder (ExifReader 4.60.1, `load(buffer, { expanded: true })`):

- JPEG, WebP and PNG: camera, lens, date, exposure and ISO are read. exifr fails on WebP with "Unknown file format".
- `DateTimeOriginal` is the camera's raw text, as ADR-017 needs.
- `gps.Latitude` and `gps.Longitude` are decimal and negative for S and W.
- Fractions arrive as `[numerator, denominator]`, `[0, 0]` for a broken one.
- All 14 example photos: make, model, lens, date, ISO, aperture, focal length and exposure time equal exifr's.
- Not settled: the TIFF test file gave no EXIF with either library, probably because of how it was made.

## Relation to PR #3

This replaces the WebP part of that PR and conflicts with its code, which builds on exifr. Still useful from it: the camera fixtures, and the fallback tags for photographer, lens and ISO. Its author should be told before rebasing. ADR-018 is reserved for the PR (docs/adr/README.md, ADR-019).

## Tasks

- [ ] ADR for the switch: supersedes ADR-004; settle what happens to the reserved ADR-018
- [ ] Add `exifreader`, remove `exifr` from package.json; tests use exifr too (test/example-site.test.ts)
- [ ] Rewrite `readExif` and remap `buildExifData`; dates stay raw text (ADR-017), broken or zero values stay missing (obscura-3hqv, obscura-x9iw)
- [ ] Keep the warnings: missing or corrupt EXIF warns and continues; `collectIssues` still reports date, camera and lens
- [ ] WebP: test with a real export, not only a generated file
- [ ] TIFF and PNG: test with real files
- [ ] GPS: don't write coordinates into sidecars unless the setting from obscura-0fku is there and switched on
- [ ] Decide which fallback tags from PR #3 to take over
- [ ] Compare a scratch build of a real site before and after: no sidecar value may change unexpectedly
- [ ] Docs: content-model.md, cli.md
