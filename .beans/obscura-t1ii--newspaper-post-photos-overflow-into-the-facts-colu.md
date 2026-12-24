---
# obscura-t1ii
title: 'Newspaper: post photos overflow into the facts column on wide screens'
status: completed
type: bug
priority: normal
created_at: 2026-12-24T16:19:09Z
updated_at: 2026-12-24T16:21:23Z
---

From 80em the photos in a post break out 4rem on both sides, but the facts column sits only 3rem to the right, so the photo runs under its rule. Fix: in posts, a smaller even breakout (1.5rem each side) that stays clear of the rule; simple pages keep the 4rem breakout. (A left-only breakout was tried first and looked unbalanced.)

- [x] Failing theme test
- [x] Fix in style.css
- [x] Full suite green

## Summary of Changes

From 80em, photos in a post break out 1.5rem on each side: centred on the text and 1.5rem clear of the facts column's rule. Simple pages keep the 4rem breakout on both sides. Theme test added (failed before the fix); checked in headless Chromium at 1400px.
