---
# obscura-umji
title: Edit the photographer in the sidecar editor
status: completed
type: feature
priority: normal
created_at: 2026-12-29T23:53:41Z
updated_at: 2026-12-30T00:03:54Z
---

The sidecar editor can edit title, location, caption, tags, license and listed, but not `photographer`: for a photo by somebody else, the file has to be edited by hand.

A text field between tags and license, in the full-screen and the step-by-step editor. Empty means: from the photo's EXIF, or else `default_photographer`, which the editor shows. It doesn't count towards "incomplete", and **p** doesn't copy it.

## Todo

- [x] Session and writing, with undo and clearing
- [x] Full-screen editor, also at 80×24
- [x] Step-by-step editor
- [x] Docs

## Summary of Changes

- Field "Photo by" in the full-screen editor ("Photographer" doesn't fit the label column), "Edit photographer" in the step-by-step one. Empty, it says what applies: "from EXIF, or site default (…)".
- In a window about 80×24, the caption shrinks to one line while location or tags have the focus: with one more field, the suggestions overlapped the fields.
- The screenshot in the README (`docs/assets/sidecar.webp`) doesn't show the field yet.

- Suggestions from the photographers already used, the previous photo's first, in both editors. Unlike a location, a typed name is never respelled: the site doesn't group photos by photographer.
