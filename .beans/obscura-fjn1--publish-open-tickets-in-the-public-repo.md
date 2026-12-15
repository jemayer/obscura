---
# obscura-fjn1
title: Publish open tickets in the public repo
status: completed
type: task
priority: normal
created_at: 2026-12-15T22:26:23Z
updated_at: 2026-12-15T22:26:54Z
---

Start fresh with a public backlog: track only open tickets (todo and draft) in .beans/, keep completed and scrapped ones in the private archive repo (jemayer/obscura-beans).

- [x] Fix escaped backticks and literal \n line breaks in ticket bodies
- [x] Move the private repo out of .beans/ (now an archive)
- [x] Copy open tickets into .beans/
- [x] Stop ignoring .beans/
- [x] Update ADR-008 and CONTRIBUTING.md

## Summary of Changes

Tracked .beans/ again with the 36 open tickets (20 draft, 16 todo), escaping defects fixed. Completed and scrapped tickets stay in the private archive repo. Added an ADR-008 addendum and updated the ticket note in CONTRIBUTING.md.
