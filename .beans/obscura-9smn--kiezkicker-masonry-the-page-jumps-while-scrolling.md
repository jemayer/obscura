---
# obscura-9smn
title: 'Kiezkicker masonry: the page jumps while scrolling'
status: completed
type: bug
priority: high
created_at: 2026-12-28T23:21:03Z
updated_at: 2026-12-28T23:25:27Z
---

Reported by the maintainer on the live site ("Collateral Damage", 86 photos). Since 0.5.0 (obscura-iuy3, fb55f6c), every photo that loads while scrolling makes gallery-layout.js clear the placement of all cards before measuring. The page height changes for a moment, and Firefox and WebKit move the scroll position.

Measured on a copy of the real site, scrolling the whole gallery with delayed images:

| Engine | Jumps before fb55f6c | Since |
|---|---|---|
| Firefox | 0 | 5-6, up to 700px |
| WebKit | 0 | 15-22, up to 9,780px |
| Chromium | 0 | 0, but 2-3 times the layout time |

## Todo
- [x] Clear the placement only when the page's width has changed
- [x] Failing test first; rotation (obscura-iuy3) still works
- [x] Measure again in all three engines

## Summary of Changes

`gallery-layout.js` remembers the page's width when it last placed the cards and clears their places only when it has changed. Measured again: no jumps in Firefox, WebKit and Chromium at 1440 and 820px, and 3 to 2 columns after a rotation still works (WebKit).
