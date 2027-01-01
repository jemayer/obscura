---
# obscura-bp5z
title: 'Other themes: Cmd/Ctrl-click on a photo and reduced motion'
status: completed
type: bug
priority: low
created_at: 2027-01-01T02:29:51Z
updated_at: 2027-01-01T14:37:50Z
---

Found while reviewing Editorial (obscura-uxhr), from the code only, not tried in a browser:

- [x] Boutique, Kiezkicker, Newspaper: lightbox.js takes over clicks with Cmd, Ctrl, Shift or Alt, so a photo can't be opened in a new tab. Fixed in Editorial's lightbox.js
- [x] Kiezkicker, Newspaper: no prefers-reduced-motion rule in the assets; check whether anything moves

## Summary of Changes

- Boutique, Kiezkicker, Newspaper: lightbox.js leaves clicks with Cmd, Ctrl, Shift or Alt to the browser. Shared test for every theme; Editorial's own copy removed.
- Kiezkicker: with reduced motion, the menu, the marker, the prints and scrolling no longer move.
- Newspaper needs no such rule: tried in Chromium and WebKit, nothing of its own moves, and PhotoSwipe switches off its own animations, except the small loading sign.
