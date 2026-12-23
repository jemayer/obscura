---
# obscura-ov4m
title: 'Dev: changes during a rebuild are dropped'
status: todo
type: bug
created_at: 2026-12-23T08:54:22Z
updated_at: 2026-12-23T08:54:22Z
---

## Problem

In `src/dev.ts`, `rebuild()` returns early while a rebuild is running (`if (rebuilding) return;`). A file saved during a rebuild never triggers another one, so `dist/` stays stale until the next change.

## Fix

Remember that a change arrived while rebuilding and run one more rebuild when the current one finishes (coalesce: several changes → one follow-up build).

## Tasks

- [ ] Extract the rebuild scheduling into a testable unit
- [ ] Queue one follow-up rebuild when changes arrive mid-build
- [ ] Tests: change during build triggers exactly one follow-up; burst of changes coalesces
- [ ] CHANGELOG entry
