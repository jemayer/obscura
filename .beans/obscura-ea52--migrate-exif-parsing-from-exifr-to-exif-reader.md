---
# obscura-ea52
title: Migrate EXIF parsing from exifr to exif-reader
status: todo
type: bug
priority: normal
created_at: 2026-08-31T16:48:14Z
updated_at: 2026-12-29T12:21:33Z
---

Replace the unmaintained `exifr@7.1.3` (final release May 2022) with `exif-reader` (v2.0.3, published Dec 2025, MIT, **zero runtime dependencies**, fully typed from the Exiv2 tag tables).

Follow-up to [[obscura-ia6l]], where exifr's path-based reader turned out to be broken on current Node. That fix works and is stable — it bypasses the broken code path rather than depending on upstream — so this is **planned work, not urgent**.

## Why exif-reader

sharp already exposes the raw EXIF block as `Metadata.exif?: Buffer`, and the pipeline already runs sharp over every photo for resizing. Parsing that buffer means the current redundant full-file `readFile()` in `readExif` disappears — one read per photo instead of two. Format coverage holds: `SUPPORTED_EXTENSIONS` is jpg/jpeg/png/tiff/tif/webp, all native sharp formats, no RAW.

Alternatives considered: `exiftool-vendored` (v37.2.0, very actively maintained, most complete) bundles a Perl distribution and a background process pool — too heavy for an SSG, and its RAW/makernote coverage would go unused. Everything else on npm (piexifjs, exif-parser, ts-exif-parser, fast-exif) is as dead as exifr.

## Migration cost — mostly GPS

exifr returned decimal `latitude`/`longitude` for free. exif-reader returns raw EXIF:

```
GPSInfo.GPSLatitude:    number[]   // [degrees, minutes, seconds]
GPSInfo.GPSLatitudeRef: string     // 'N' | 'S'
GPSInfo.GPSLongitude:   number[]
GPSInfo.GPSLongitudeRef: string    // 'E' | 'W'
```

DMS -> decimal is ~10 lines and easy to get subtly wrong for southern/western hemispheres (ref must negate). Needs its own tests.

Shape also changes from flat to IFD-structured, so `buildExifData` needs remapping:

| Current (exifr, flat) | exif-reader |
|---|---|
| `Make`, `Model`, `Artist` | `Image.*` |
| `DateTimeOriginal` | `Photo.DateTimeOriginal` (already a `Date`) |
| `LensModel`, `FNumber`, `FocalLength`, `ExposureTime` | `Photo.*` |
| `ISO` | `Photo.ISOSpeedRatings` |
| `latitude` / `longitude` | derive from `GPSInfo` |

## Clarification

Is https://github.com/jemayer/obscura/pull/3 also resolved by this ticket?

## Tasks

- [ ] Add `exif-reader`, remove `exifr` from package.json
- [ ] Rewrite `readExif` to take the EXIF buffer from sharp's `metadata()` rather than reading the file itself
- [ ] Remap `buildExifData` / `ExifrOutput` to the IFD-structured output
- [ ] Implement DMS -> decimal GPS conversion, negating on S/W refs
- [ ] Tests for GPS conversion across all four hemisphere combinations
- [ ] Verify existing `readExif` tests still pass (real EXIF, no EXIF, missing file)
- [ ] Preserve current warning semantics: missing/corrupt EXIF warns and continues, never hard-errors (per CLAUDE.md error policy)
- [ ] Confirm `collectIssues` still reports 'no date' / 'no camera info' / 'no lens info' correctly
- [ ] Check whether folding EXIF into the sharp call lets `gallery.ts` and `image-processing.ts` share one sharp instance per photo
- [ ] Update docs if EXIF behaviour or supported fields change
