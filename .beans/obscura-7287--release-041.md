---
# obscura-7287
title: Release 0.4.1
status: in-progress
type: task
priority: normal
created_at: 2026-12-26T11:53:05Z
updated_at: 2026-12-26T11:54:11Z
---

Cut 0.4.1: EXIF warning summary (obscura-5mi8), dependency check (obscura-tnp8), file names in the sidecar editor (obscura-g6r8), newspaper and editorial fixes (obscura-t1ii, obscura-eipw, obscura-0imp). Release notes mention the new project homepage https://obscura.md.

- [x] Changelog checked against git log v0.4.0..main
- [x] npm audit: still 5 high (domutils under cheerio, obscura-42ab), named in the notes
- [x] Upgrade check on a copy of the real site: v0.4.0 → main, npm ci + incremental build, 320/320 images from cache, image and site checksums unchanged
- [x] Version bump and changelog on release/0.4.1
- [ ] PR merged, CI green on main
- [ ] Tag v0.4.1 and GitHub release (ask first)
