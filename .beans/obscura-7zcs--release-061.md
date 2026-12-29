---
# obscura-7zcs
title: Release 0.6.1
status: in-progress
type: task
created_at: 2026-12-29T00:04:34Z
updated_at: 2026-12-29T00:04:34Z
---

Follow docs/releasing.md. Bug fixes only: masonry galleries no longer jump while photos load (obscura-9smn, obscura-syb2).

## Todo
- [x] Dependencies and npm audit: only major updates left, which have their own tickets; obscura-42ab unchanged (cheerio is still 1.2.0), known issue
- [x] Upgrade check on a copy of the real site (0.6.0 against b39ada1, all three themes)
- [x] Version and changelog
- [ ] Merge, green CI on main
- [ ] Tag and GitHub release
