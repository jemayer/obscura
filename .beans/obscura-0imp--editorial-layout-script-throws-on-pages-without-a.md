---
# obscura-0imp
title: 'Editorial: layout script throws on pages without a photo grid'
status: completed
type: bug
priority: normal
created_at: 2026-12-25T01:10:48Z
updated_at: 2026-12-25T01:12:59Z
---

themes/editorial/templates/base.html:142: (document.querySelector('.gallery-grid[data-default-layout]') || {}).getAttribute(...) throws a TypeError on every page without a grid, unless a layout choice is saved. Only the layout script stops (not needed there), so nothing visible; an error in the console.

- [x] Failing test (runs the built page's script against a minimal fake DOM)
- [x] Guard
- [x] Full suite green

## Summary of Changes

The default layout is read only when a grid exists. The test takes the layout script from a built page without a grid and runs it in node:vm against a minimal fake page; it threw the reported TypeError before the fix.
