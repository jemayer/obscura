---
# obscura-g6r8
title: 'Sidecar editor: show file names (toggle in the list, always in the info line)'
status: completed
type: feature
priority: normal
created_at: 2026-12-25T00:34:20Z
updated_at: 2026-12-25T00:37:16Z
---

Issue #52 comment: with 20 photos titled "Untitled" the list shows 20 identical rows; the editor shows the file name nowhere once a title exists (and new sidecars always get "Untitled"). The default sort, by file name, sorts by something you can't see.

Not in scope: defaulting the title to the file name ("Untitled" is a real title, maintainer decision 2026-12-23; file names would end up as public headlines).

- [x] `n` toggles the list between titles and file names, all rows, for the session; key bar entry `n names`
- [x] File name first in the info line under the preview
- [x] File names in the list shortened in the middle, extension kept
- [x] Docs: docs/sidecar-editor.md
- [x] Full suite green, checked in a real terminal

## Summary of Changes

- `n` in the photo list switches all rows between titles and file names for the session; key bar `n names`.
- File names in the list are shortened in the middle (`shortenMiddle`, src/tui/shorten.ts), the end getting the larger share, so the number and extension stay: `coma-photog…poly-00006.jpg`.
- The info line under the preview starts with the file name.
- docs/sidecar-editor.md: screen mock-up, list and info line, new File names section, key reference.
- Checked in a real terminal on a copy of the real site (film gallery: 15 Untitled rows become 25 distinct file names).
