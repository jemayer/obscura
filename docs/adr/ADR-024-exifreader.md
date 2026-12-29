# ADR-024: ExifReader for Photo Metadata

- **Date:** 2026-12-29
- **Status:** Accepted
- **Supersedes:** [ADR-004](ADR-004-exifr.md)

## Context

exifr has had no release and no commit since August 2021. Its own file reader
fails on current Node versions, and it can't read WebP, one of the four formats
Obscura accepts: every WebP photo was reported as "corrupt EXIF" (found by
Eastern-Dream, PR #3). It also silently left out GPS positions because of the
way Obscura selected the fields (obscura-0fku).

The library must read JPEG, PNG, TIFF and WebP, return dates as the camera's
text (ADR-017), and cope with missing and damaged metadata.

## Decision

**ExifReader (`exifreader` on npm) reads the metadata of photos.** Only
`src/exif.ts` uses it, and asks it for the EXIF group only.

GPS positions are not taken over: that waits for a setting that is off by
default (obscura-0fku).

## Alternatives

- **Keep exifr** and hand it the EXIF block that sharp extracts: fixes WebP, but
  stays with an abandoned library.
- **exif-reader:** maintained, with little activity. Reads EXIF only, and returns
  dates as finished `Date` objects.
- **exiftool-vendored:** the most complete, but bundles ExifTool, too heavy for a
  site generator.
- **Forks of exifr:** hardly used.

## Consequences

- WebP photos show their camera, lens, date and exposure, also with an existing
  sidecar whose fields are empty. Their date can change their place in a gallery.
- For all other photos nothing changes: on a real site with 319 photos, and the
  camera fixtures from PR #3, old and new values were the same.
- Dates need no option any more to stay text; fractions arrive as numerator and
  denominator, and `src/exif.ts` divides them.
- IPTC and XMP (titles, keywords) can be read with the same library later
  (obscura-bdua). XMP needs `@xmldom/xmldom`, an optional dependency of
  ExifReader. Without it ExifReader prints a warning of its own, so it should
  then become a dependency of Obscura: the pipeline never prints.
- ExifReader is licensed under the MPL 2.0; Obscura uses it unmodified.
- ADR-018 was reserved for PR #3, whose library question is settled here. The
  number stays unused.

## Addendum (2026-12-29): GPS

The setting is `read_gps_from_files` in `site.yaml` (obscura-0fku).

- **A setting, not a file next to the photos:** it is one privacy decision for
  the whole site.
- **Off by default,** and anything but `true` counts as off, with a warning. No
  sidecar contained coordinates before, and an update must not start writing
  them unasked.
- **The sidecar is the only way in.** Only creating a sidecar reads the
  coordinates of a photo. Gallery loading, which falls back to EXIF for every
  other empty field, never does; otherwise deleted coordinates would come back
  through `photo.metadata`.
- **Only a usable position counts:** both values, within range, rounded to 6
  decimals. 0/0 is what some cameras write without a fix.
