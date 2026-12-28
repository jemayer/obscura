---
# obscura-hywz
title: 'Sidecar editor: align the hidden photo counts in the gallery list'
status: completed
type: task
created_at: 2026-12-28T14:07:21Z
updated_at: 2026-12-28T14:07:21Z
---

In the full-screen gallery list, "5 hidden" started right after the incomplete count, so it moved from row to row.

- [x] Hidden counts form a column of their own, numbers right-aligned like the photo counts
- [x] Incomplete counts, "complete" and "empty" right-aligned too
- [x] In a window too narrow for the rows, the bars are left out, so that no row wraps
- [x] Tests, and the sketch in docs/sidecar-editor.md

## Summary of Changes

`src/tui/gallery-picker.tsx` works out all column widths in one place (`Columns`) and pads the numbers to them. The app passes the window's width; if the widest row doesn't fit, all rows are drawn without bars.
