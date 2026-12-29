---
# obscura-7zcs
title: Release 0.6.1
status: completed
type: task
priority: normal
created_at: 2026-12-29T00:04:34Z
updated_at: 2026-12-29T00:11:47Z
---

Follow docs/releasing.md. Bug fixes only: masonry galleries no longer jump while photos load (obscura-9smn, obscura-syb2).

## Todo
- [x] Dependencies and npm audit: only major updates left, which have their own tickets; obscura-42ab unchanged (cheerio is still 1.2.0), known issue
- [x] Upgrade check on a copy of the real site (0.6.0 against b39ada1, all three themes)
- [x] Version and changelog
- [x] Merge, green CI on main (#128, b2ecddb)
- [x] Tag and GitHub release

## Summary of Changes

Obscura 0.6.1 is published: https://github.com/jemayer/obscura/releases/tag/v0.6.1. Known issue in the notes: obscura-42ab (npm audit), waiting for a new cheerio.
