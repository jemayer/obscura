---
# obscura-2u61
title: Release 0.4.2
status: completed
type: task
priority: normal
created_at: 2026-12-26T16:37:18Z
updated_at: 2026-12-26T16:49:46Z
---

Patch release with the work since 0.4.1.

## Todo

- [x] Changelog section 0.4.2 (all PRs since v0.4.1, upgrade notes)
- [x] Upgrade check on a copy of the real site (v0.4.1 baseline vs main)
- [x] npm audit noted in the release notes (obscura-42ab, no upstream fix)
- [x] Version bump, release PR
- [x] Tag v0.4.2 and GitHub release (ask first)

## Upgrade check (2026-12-26)

Copy of the real site (`cp -c -R`, 320 photos), built on v0.4.1, then on the new code (main + PR #66): 320/320 photos from the image cache, all 1613 non-HTML files in dist/ byte-identical, no file under site/ changed. EXIF warnings 91 → 87.

## Summary of Changes

- PR #67 merged as 4b872ad; CI green on all five jobs.
- Annotated tag v0.4.2 on 4b872ad; GitHub release "Obscura 0.4.2" marked latest, notes from the CHANGELOG section with links pinned to the tag.
- The published 0.4.1 notes were corrected: obscura.md has no blog.
