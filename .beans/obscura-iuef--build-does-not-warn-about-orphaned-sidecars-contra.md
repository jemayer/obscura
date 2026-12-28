---
# obscura-iuef
title: Build does not warn about orphaned sidecars, contrary to ADR-011
status: todo
type: bug
priority: normal
created_at: 2026-09-26T16:00:18Z
updated_at: 2026-12-28T15:54:46Z
---

ADR-011 states:

> A fresh clone requires the user to provide their images before building — the
> build will warn about missing images referenced by sidecars

**No such warning exists.** There is no orphan-sidecar detection anywhere in
`src/` — `grep -rn "orphan\|missing image" src/*.ts` returns nothing.
`loadPhotosForGallery` (`src/gallery.ts:16`) iterates image files and derives the
sidecar path from each one, so a `.yaml` whose image is absent is never looked at.
The ADR documents behaviour that was never implemented.

## Why it matters

Sidecars hold the hand-written metadata — titles, locations, captions, tags — and
are the files ADR-011 specifically protects from gitignore so the user's
"metadata library" survives. Rename `brooklyn-bridge.jpg` to
`brooklyn-bridge-6am.jpg` and the old sidecar is silently stranded: the build
regenerates a fresh `Untitled` sidecar for the new filename and every caption you
wrote is dropped from the site with no output at all. The user finds out by noticing
a blank caption.

A fresh clone with no images is the benign case the ADR was describing, and it
should stay a warning there too — never an error, since an empty build is the
documented outcome.

## Approach

After loading a gallery, compare the `.yaml` files present against the sidecar
paths actually consumed, and warn for each leftover. Route it through the existing
`ExifWarning` / `formatExifWarnings` collection path (`src/exif.ts`,
`src/build.ts:104`) so it surfaces with the other warnings rather than inventing a
second channel — or generalise that channel if the name no longer fits.

Warn, never error: this is the "missing/corrupt EXIF" side of the error policy in
CLAUDE.md, not the shortcode side. The user may be mid-import.

## Shares a code path with dangling refs

This is the same "declared but absent" check as dangling `.ref.yaml` targets in
obscura-rzru — both compare what a gallery directory declares against what actually
loaded. Worth implementing so the two share one helper. Not marked as blocking,
since either can land first, but whoever goes second should reuse the first's
structure.

## Todo

- [ ] Detect `.yaml` files in a gallery directory with no corresponding image (excluding `index.md`, `.ref.yaml`, and any other non-sidecar YAML)
- [ ] Warn once per orphan, naming the file and the image it expected
- [ ] Never fail the build; a gallery of nothing but orphaned sidecars still builds
- [ ] Tests: orphaned sidecar warns; renamed photo produces exactly one warning for the stale sidecar; a gallery with no images at all warns per sidecar and builds
- [ ] `npm run typecheck && npm run lint && npm test`
- [ ] Re-read ADR-011's consequences against the implemented behaviour and correct the ADR if the wording still overstates what the build does
- [ ] Mention the warning in `docs/content-model.md` where sidecars are described
- [ ] Commit

**Docs:** when this is fixed, update "A Note on Photos and Git" in `docs/getting-started.md` and the addendum in ADR-011.
