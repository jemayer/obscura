---
# obscura-ov4m
title: 'Dev: changes during a rebuild are dropped'
status: completed
type: bug
priority: normal
created_at: 2026-12-23T08:54:22Z
updated_at: 2026-12-28T17:39:45Z
---

## Problem

In `src/dev.ts`, `rebuild()` returns early while a rebuild is running (`if (rebuilding) return;`). A file saved during a rebuild never triggers another one, so `dist/` stays stale until the next change.

## Fix

Remember that a change arrived while rebuilding and run one more rebuild when the current one finishes (coalesce: several changes → one follow-up build).

## Tasks

- [x] Extract the rebuild scheduling into a testable unit
- [x] Queue one follow-up rebuild when changes arrive mid-build
- [x] Tests: change during build triggers exactly one follow-up; burst of changes coalesces
- [x] CHANGELOG entry: not needed, it is written at release time

## Summary of Changes

- `src/rebuild-queue.ts`: one rebuild at a time; changes during it are combined into one follow-up. Used by `src/dev.ts`.
- No endless loop: a build writes only missing sidecars into the watched folders, so the follow-up has nothing left to write. Tried in a scratch copy with 30 photos and a post added during rebuilds: 4 rebuilds, then quiet, everything built. Before: 2 rebuilds, 9 photos and the post missing.
- Not covered: changes during the initial build, because the watcher starts after it.
