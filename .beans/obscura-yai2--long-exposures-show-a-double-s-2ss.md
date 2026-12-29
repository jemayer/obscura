---
# obscura-yai2
title: Long exposures show a double s (2ss)
status: completed
type: bug
priority: normal
created_at: 2026-12-29T13:37:21Z
updated_at: 2026-12-29T16:14:52Z
---

## Problem

`formatShutterSpeed` (src/exif.ts) returns `1/250` below one second, but `2s` from one second up. All three themes (photo.html) and the editor's info line (`buildContextLine`, src/sidecar-edit.ts) add another "s", so a 2-second exposure should show as "2ss". Found by reading the code on 2026-12-29, not yet reproduced in a built page.

- Generated sidecars contain the value, so existing ones already have `shutter_speed: 2s`. Fixing only the EXIF side is not enough, and existing sidecars must not be rewritten.
- `recover` (src/recover/parse-photo.ts) looks for a number followed by a single "s", so it probably misses "2ss" on sites already built.
- Exposures of one second or more are not rounded either.

## Todo

- [x] Reproduce with a long exposure: site, editor, recover
- [x] Store and pass on the value without the unit, as for `1/250` (test/exif.test.ts expects `1s` and `2s` today)
- [x] Accept `2s` from existing sidecars and show it as "2s", on the site and in the editor
- [x] Decide: round long exposures? Yes, to 2 decimals like focal length and aperture (ADR-023)
- [x] Decide: should `recover` also read "2ss"? Yes, sites already built contain it
- [x] Tests for the above; check docs/content-model.md (`shutter_speed`)

## Summary of Changes

- Reproduced in a scratch build: "2ss" on the photo page and in the editor's info line, no shutter speed in `recover`, and "2.50000009999998ss" for an unrounded value.
- `formatShutterSpeed` returns the value without a unit, rounded from one second up. Templates and the editor are unchanged: they add the "s".
- `readShutterSpeed` (src/measurements.ts) reads `2s`, `1/250s` and `2,5` from sidecars; existing sidecars are not rewritten.
- `recover` reads "2ss" too.
- Docs: content-model.md, theming.md, addendum to ADR-023.
