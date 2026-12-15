---
# obscura-ucz1
title: Build summary report
status: draft
type: feature
priority: normal
created_at: 2026-03-05T13:14:44Z
updated_at: 2026-03-05T13:14:44Z
parent: obscura-5mpy
---

## Problem

After `npm run build` completes, the user sees image processing logs and then... nothing. There's no summary of what was built. For a photographer managing a growing portfolio, a quick "here's what your site looks like" moment builds confidence that everything worked.

## Requirements

- Print a summary table/block after a successful build:
  - Number of galleries (listed / total)
  - Number of photos processed (new / cached / total)
  - Number of blog posts
  - Number of pages
  - Number of tags and locations
  - Total build time
  - Output directory size
  - Any warnings (count, with details already printed above)
- On warnings, repeat the count at the end so it's not buried in scrollback
- Keep it compact — this should fit in one terminal screen

## Considerations

- The build orchestrator (`src/build.ts`) already tracks most of this data; it's a matter of collecting and formatting it
- Could use a simple box-drawing format or just clean aligned text
- `npm run dev` (watch mode) could show a shorter version on each rebuild
