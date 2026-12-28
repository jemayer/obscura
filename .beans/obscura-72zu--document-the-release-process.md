---
# obscura-72zu
title: Document the release process
status: completed
type: task
priority: normal
created_at: 2026-12-28T07:58:26Z
updated_at: 2026-12-28T07:59:41Z
---

The release procedure lived only in the agent's memory. Write it down.

- [x] docs/releasing.md (public): the procedure
- [x] CONTRIBUTING.md links it; the line asking contributors for an Unreleased changelog entry is fixed
- [x] CLAUDE.local.md: maintainer-only parts (real-site upgrade check, OK for tags and releases)
- [x] Agent memory points to the docs instead of holding the procedure

## Summary of Changes

- New docs/releasing.md: the release checklist in six steps (what's on main, dependencies and audit, version and changelog, upgrade check, merge and CI, tag and GitHub release) plus corrections after a release.
- CONTRIBUTING.md: contributors no longer add changelog entries (it is written at release time); new Releases section linking the checklist.
- CLAUDE.local.md (gitignored): Releases section with the maintainer-only parts.
- Agent memory now only points to these two places.
