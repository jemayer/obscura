---
# obscura-iuy3
title: 'Kiezkicker masonry: grid stays at 3 columns after rotating to portrait'
status: completed
type: bug
priority: normal
created_at: 2026-12-27T18:40:32Z
updated_at: 2026-12-27T18:45:27Z
---

Reported on social media: on an iPad 11" a Kiezkicker gallery in masonry mode keeps its 3-column layout when the iPad is rotated from landscape to portrait; only a reload shows the 2-column grid.

Cause: gallery-layout.js writes each card's column inline (grid-column: 3). After the CSS switches to 2 columns, those cards create an implicit third column, so columnsOf() reads 3 from the computed grid-template-columns and places everything in 3 columns again. Reproduced in headless Chrome: 1180px → 820px gives tracks 140px 140px 413px, cards still in columns 1,2,3.

- [x] layoutMasonry clears earlier placements before counting columns and measuring
- [x] Test: run the real script with a simulated page, 3 → 2 columns on resize, no card left in column 3
- [x] Browser check (Playwright, Chromium and WebKit): 1180 → 820 → 1180 → 375px follows 2/3/2 columns; the old script stays at 3
- [x] Theme README (tests line)

## Summary of Changes

- gallery-layout.js: layoutMasonry clears the previous placement before counting columns and measuring cards, so a card left in column 3 no longer adds an implicit column that keeps the grid at 3 columns.
- New tests in themes/kiezkicker/tests/masonry.test.ts run the real script on a simulated page (3 → 2 and 2 → 3 columns).
- Checked with Playwright in Chromium and WebKit (1180 → 820 → 1180 → 375px). Editorial (row spans only) and Newspaper (no masonry) are not affected.
