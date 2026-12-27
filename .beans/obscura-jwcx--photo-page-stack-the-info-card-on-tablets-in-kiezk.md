---
# obscura-jwcx
title: 'Photo page: stack the info card on tablets in Kiezkicker and Editorial'
status: completed
type: bug
priority: normal
created_at: 2026-12-27T15:06:52Z
updated_at: 2026-12-27T15:26:39Z
---

On an iPad in portrait (~820px) the photo page uses two columns (3fr/2fr from 48em), so the info card gets ~280px: in Kiezkicker values wrap and the date stamp drops to the bottom; in Editorial long values wrap.

Fix: the two-column photo layout starts at 70em in Kiezkicker and 64em in Editorial instead of 48em; below that the page stacks like on phones and in Newspaper.

- [x] Kiezkicker: photo-detail breakpoints 48em → 70em (at 64em the card is still ~355px and the stamp stays out of the header; it needs ~380px)
- [x] Editorial: photo-detail breakpoint 48em → 64em
- [x] Theme tests pin the breakpoint
- [x] Theme READMEs (CHANGELOG is written at release time)
- [x] Screenshots at 375, 820, 1024, 1120 and 1180px checked

## Summary of Changes

- Kiezkicker: the photo page's two columns (and the card's placement) start at 70em instead of 48em; below that the index card sits under the title and caption, wide enough for one-line values and the stamp next to the header.
- Editorial: the same at 64em.
- New theme tests pin both breakpoints; theme READMEs updated.
