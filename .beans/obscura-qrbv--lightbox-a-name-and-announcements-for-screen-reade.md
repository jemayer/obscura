---
# obscura-qrbv
title: 'Lightbox: a name and announcements for screen readers in all themes'
status: completed
type: bug
priority: normal
created_at: 2026-12-31T17:58:38Z
updated_at: 2026-12-31T18:00:40Z
---

In Editorial, Kiezkicker and Newspaper, the lightbox is a dialog without a name, doesn't say that it covers the page, and is silent when the photo changes. Boutique has all three (obscura-rds3).

- [x] `aria-label`, `aria-modal` and a `role=status` announcement in the three themes, as in Boutique
- [x] Test in the theme contract, so it holds for every built-in theme
- [x] docs/theming.md: rule for theme authors
- [x] Checked in a browser, with axe

## Summary of Changes

Editorial, Kiezkicker and Newspaper name their lightbox "Photo viewer", mark it as modal and announce "Photo 2 of 9: …". The theme contract runs each theme's lightbox script and checks this, for Boutique too. Checked with the example site in Chromium (axe) and WebKit at 390 and 1440px; not in Firefox and not with a real screen reader.

Found, not changed: the licence label in the lightbox caption of Editorial and Newspaper has too little contrast (axe, 1440px).
