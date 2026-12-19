---
# obscura-yv0r
title: 'Kiezkicker: Flutlicht ball beside the burger on phones'
status: completed
type: task
created_at: 2026-12-19T23:03:55Z
updated_at: 2026-12-19T23:03:55Z
---

On phones the ⚽ theme toggle was inside the burger menu. It is now its own header item, right of the burger; on wider screens it follows the menu links exactly as before (pixel-identical).

- [x] Button moved out of the nav in base.html, after the burger
- [x] Phone rules for the ball inside the menu removed
- [x] Desktop position kept (margin and a measured 5.53px baseline offset)
- [x] Docs

## Summary of Changes

The theme toggle is a header item after .nav-toggle. On phones it sits right of the burger, centred on it; the menu sheet holds only the links. On wider screens a margin (space-lg minus space-md) and top: 0.3457rem keep the ball exactly where it was inside the menu (48/48 desktop and tablet screenshots identical apart from the known rebuild-noise tag page). Tested: markup order, no menu rules left, desktop margin; checked at 320/390 in both modes that the ball toggles Flutlicht.
