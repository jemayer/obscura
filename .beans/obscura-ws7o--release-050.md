---
# obscura-ws7o
title: Release 0.5.0
status: completed
type: task
priority: normal
created_at: 2026-12-28T02:57:10Z
updated_at: 2026-12-28T03:16:10Z
---

Cut 0.5.0: hidden photos, unlisted gallery pages, the sidecar editor's listed toggle, folder warnings, build messages, recovery fixes, theme fixes since 0.4.2.

## Todo
- [x] npm audit and outdated checked (known cheerio/domutils issue; in-range updates)
- [x] Upgrade check on a scratch copy of the real site (0.4.2 baseline vs main)
- [x] CHANGELOG 0.5.0 with upgrade notes; version bump
- [x] Release PR merged, CI green on main
- [x] Tag v0.5.0 and GitHub release (ask first)

## Summary of Changes

- Minor dependency updates first (#86, obscura-1fhs); release PR #87 (squash commit 6e55963), CI green in all five jobs.
- Upgrade check on a copy of the real site (319 photos): no image rewritten, site/ unchanged, one new page for the unlisted gallery; only theme CSS and gallery script differ otherwise.
- npm audit: the known domutils findings stay; overriding to domutils 4.1.2 breaks recovery (cheerio's css-select), so the known-issue note says why.
- Annotated tag v0.5.0 on 6e55963 and GitHub release "Obscura 0.5.0" (latest), links pinned to the tag.
- Follow-up: a test flake on Node 22 (Tab, then typing into the list; 'h' now hides) seen on the #86 merge.
