---
# obscura-ydap
title: Release 0.4.0
status: completed
type: task
priority: normal
created_at: 2026-12-23T13:11:26Z
updated_at: 2026-12-23T13:21:01Z
---

Cut 0.4.0: the full-screen sidecar editor (obscura-lt6v), build progress and shorter camera names (obscura-3ui8).

- [x] Changelog checked against git log v0.3.2..main
- [x] npm audit: 5 high (domutils under cheerio, obscura-42ab), no upstream fix yet; named in the notes
- [x] Upgrade check on a copy of the real site: npm ci + incremental build, no image or sidecar changed, no long camera names left
- [x] Version bump and changelog on release/0.4.0
- [x] PR merged, CI green on main
- [x] Tag v0.4.0 and GitHub release (ask first)

## Summary of Changes

- Version 0.4.0 with changelog, upgrade notes and the known npm audit issue (PR #47); README section for the sidecar editor; forks update with a normal build.
- CI green on main (f19c26e); annotated tag v0.4.0; GitHub release "Obscura 0.4.0", marked latest, notes with links pinned to the tag.
- The 0.3.2, 0.3.1 and 0.3.0 release notes had relative links that broke on GitHub's release page; all now point to the docs at their own tag.
