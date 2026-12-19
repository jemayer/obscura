---
# obscura-sn4a
title: 'Kiezkicker: gallery covers full width on narrow screens'
status: completed
type: feature
created_at: 2026-12-19T23:37:01Z
updated_at: 2026-12-19T23:37:01Z
---

Gallery index ("Inhalt") below 40em: the cover above each gallery's line was capped at 16rem and sat on the left. Now it is as wide as the column; on a phone held sideways its width is capped at 105svh (3:2, so no taller than 70% of the screen) and the entry is centred.

## Summary of Changes

- `.kk-toc__link`: `width: min(100%, 105svh)` (vh fallback), `margin-inline: auto`; reset to `auto`/0 from 40em.
- `.kk-toc__cover`: no 16rem cap.
- Test "gives a gallery cover the whole width on narrow screens, centred"; docs updated.
