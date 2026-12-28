---
# obscura-1fhs
title: Minor dependency updates before 0.5.0
status: completed
type: task
priority: normal
created_at: 2026-12-28T03:03:59Z
updated_at: 2026-12-28T03:03:59Z
---

In-range updates found while preparing 0.5.0 (obscura-ws7o): @clack/prompts 1.9.1 (with @clack/core 1.6.1), nunjucks 3.2.5, minimatch 11.0.28. Only package-lock.json changes.

## Summary of Changes

- `npm update`: the four packages above; nothing added or removed.
- Typecheck, lint, format and 1086 tests pass.
- The example site builds the same before and after: same files, every page, feed, stylesheet and script identical apart from the build time stamp.
