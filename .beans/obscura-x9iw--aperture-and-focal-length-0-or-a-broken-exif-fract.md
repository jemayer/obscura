---
# obscura-x9iw
title: 'Aperture and focal length: 0 or a broken EXIF fraction isn''t treated as missing'
status: completed
type: bug
priority: normal
created_at: 2026-12-29T16:48:13Z
updated_at: 2026-12-29T16:53:48Z
---

## Problem

`buildExifData` (src/exif.ts) passes FNumber and FocalLength on without checking them. The exposure time had the same gap (obscura-3hqv). Reproduced on 2026-12-29 in a scratch build with generated sidecars:

| EXIF | Sidecar | Photo page | Build |
|---|---|---|---|
| 0/1 | `aperture: 0`, `focal_length: 0` | not shown | no message |
| 0/0 | `.nan` | not shown | warns on every build that the value can't be read |
| 1/0 | `.inf` | "Infinitymm · f/Infinity" | same warning on every build |

The warnings are about sidecars Obscura wrote itself. With 1/0 the EXIF value is shown because the unreadable one in the sidecar doesn't override it.

## Todo

- [x] Treat an aperture or focal length that isn't a positive number as missing
- [x] Decide what happens to existing sidecars with `0`, `.nan` or `.inf` (obscura-3hqv reads the generated `1/Infinity` as empty)
- [x] Check whether ISO and GPS have the same gap
- [x] Tests; check docs/content-model.md and ADR-023

## Summary of Changes

- `buildExifData` leaves out aperture, focal length and ISO that aren't positive numbers. ISO had the same gap; the exposure time uses the same check now.
- Existing sidecars: `.nan` and `.inf` are read as empty, without a warning. A `0` is kept and overrides EXIF, because it may be there to hide a wrong value. The files are not changed.
- The editor's info line leaves out a 0, as the themes do.
- GPS isn't affected today, because it is never read at all: obscura-0fku.
- Docs: content-model.md, addendum to ADR-023.
