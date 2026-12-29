---
# obscura-x9iw
title: 'Aperture and focal length: 0 or a broken EXIF fraction isn''t treated as missing'
status: todo
type: bug
created_at: 2026-12-29T16:48:13Z
updated_at: 2026-12-29T16:48:13Z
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

- [ ] Treat an aperture or focal length that isn't a positive number as missing
- [ ] Decide what happens to existing sidecars with `0`, `.nan` or `.inf` (obscura-3hqv reads the generated `1/Infinity` as empty)
- [ ] Check whether ISO and GPS have the same gap
- [ ] Tests; check docs/content-model.md and ADR-023
