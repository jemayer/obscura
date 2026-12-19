---
# obscura-c22t
title: 'Kiezkicker: burger menu as a ransom note'
status: completed
type: feature
priority: normal
created_at: 2026-12-19T23:14:42Z
updated_at: 2026-12-19T23:31:49Z
---

The phone menu (burger) becomes a ransom note on frosted paper: links as tilted cut-out words, the current page as a red cut-out, hover/focus lifts a word, a tap presses it. The close X is a cut-out piece right under the list (its own button inside the menu, so it never overlaps the links). Chosen from mocks M1 + X1.

- [x] Frosted sheet, cut-out links, current page
- [x] Hover, focus, press
- [x] Close button under the list; burger hidden while open
- [x] Desktop unchanged (pixel compare)
- [x] Docs

## Summary of Changes

- Phone menu (below 48em) is a ransom note on frosted paper: `color-mix` 78% paper with a 6px backdrop blur (plain paper as fallback); links are Anton cut-outs, alternately paper-on-ink and ink-on-paper, tilted in a 4-step rhythm; the current page is the red cut-out (marker circle off on phones).
- Hover and keyboard focus straighten and lift a word at once; a tap presses it. Words keep their own text colour (`--kk-cut-text`), so the general link hover colour can't turn them dark on dark.
- New `.site-nav__close` button inside the menu, after the links: a dark cut-out X, wired to the existing close; hidden on wider screens. The burger hides while the menu is open; the focus trap and Escape work as before.
- Desktop/tablet pixel-identical to HEAD (48 shots, transitions off). Docs and changelog updated.
