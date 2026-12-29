---
# obscura-yai2
title: Long exposures show a double s (2ss)
status: todo
type: bug
priority: normal
created_at: 2026-12-29T13:37:21Z
updated_at: 2026-12-29T13:37:21Z
---

## Problem

`formatShutterSpeed` (src/exif.ts) returns `1/250` below one second, but `2s` from one second up. All three themes (photo.html) and the editor's info line (`buildContextLine`, src/sidecar-edit.ts) add another "s", so a 2-second exposure should show as "2ss". Found by reading the code on 2026-12-29, not yet reproduced in a built page.

- Generated sidecars contain the value, so existing ones already have `shutter_speed: 2s`. Fixing only the EXIF side is not enough, and existing sidecars must not be rewritten.
- `recover` (src/recover/parse-photo.ts) looks for a number followed by a single "s", so it probably misses "2ss" on sites already built.
- Exposures of one second or more are not rounded either.

## Todo

- [ ] Reproduce with a long exposure: site, editor, recover
- [ ] Store and pass on the value without the unit, as for `1/250` (test/exif.test.ts expects `1s` and `2s` today)
- [ ] Accept `2s` from existing sidecars and show it as "2s", on the site and in the editor
- [ ] Decide: round long exposures?
- [ ] Decide: should `recover` also read "2ss"?
- [ ] Tests for the above; check docs/content-model.md (`shutter_speed`)
