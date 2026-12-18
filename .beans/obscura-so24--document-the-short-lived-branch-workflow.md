---
# obscura-so24
title: Document the short-lived branch workflow
status: completed
type: task
priority: normal
created_at: 2026-12-18T22:11:09Z
updated_at: 2026-12-18T22:11:30Z
---

Document the git workflow: short-lived branches off main, PRs squash-merged with a Conventional Commit title, CI must pass. Public parts in CONTRIBUTING.md and CLAUDE.md; maintainer-only parts (never push, ruleset, ticket IDs) in CLAUDE.local.md, which also needs its outdated private-beans-repo guidance replaced.

- [x] CONTRIBUTING.md: branches and squash-merge
- [ ] CLAUDE.md: branch convention
- [x] CLAUDE.local.md: beans in public repo, branch workflow

## Summary of Changes

- CONTRIBUTING.md: new "Branches and Pull Requests" section (short-lived `<type>/<topic>` branches off main, squash-merge, PR title as Conventional Commit).
- CLAUDE.md: short-lived branch convention under Key Conventions.
- CLAUDE.local.md (gitignored): git workflow for maintainers (never push, Protect Main ruleset, cleanup); beans guidance updated to the public-repo layout.
