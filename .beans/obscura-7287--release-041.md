---
# obscura-7287
title: Release 0.4.1
status: completed
type: task
priority: normal
created_at: 2026-12-26T11:53:05Z
updated_at: 2026-12-26T12:13:44Z
---

Cut 0.4.1: EXIF warning summary (obscura-5mi8), dependency check (obscura-tnp8), file names in the sidecar editor (obscura-g6r8), newspaper and editorial fixes (obscura-t1ii, obscura-eipw, obscura-0imp). Release notes mention the new project homepage https://obscura.md.

- [x] Changelog checked against git log v0.4.0..main
- [x] npm audit: still 5 high (domutils under cheerio, obscura-42ab), named in the notes
- [x] Upgrade check on a copy of the real site: v0.4.0 → main, npm ci + incremental build, 320/320 images from cache, image and site checksums unchanged
- [x] Version bump and changelog on release/0.4.1
- [x] PR merged, CI green on main
- [x] Tag v0.4.1 and GitHub release (ask first)

## Summary of Changes

- Version 0.4.1 with changelog (PR #59): quieter build output, dependency check, file names in the sidecar editor, Newspaper and Editorial fixes, `tag_page_slugs` for theme authors; the notes open with the new project homepage https://obscura.md.
- Upgrade check on a copy of the real site: no new dependencies, no clean build needed, images and sidecars unchanged.
- CI green on main (b8af856); annotated tag v0.4.1; GitHub release "Obscura 0.4.1", marked latest, doc links pinned to the tag.
