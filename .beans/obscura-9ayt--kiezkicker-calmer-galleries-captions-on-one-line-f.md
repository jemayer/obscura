---
# obscura-9ayt
title: 'Kiezkicker: calmer galleries, captions on one line, footer on phones'
status: completed
type: feature
priority: normal
created_at: 2026-12-31T17:28:10Z
updated_at: 2026-12-31T17:36:01Z
---

Follow-up to obscura-owax, from looking at it on a real site.

- [x] Galleries: no torn, opaque tape any more; clear tape and staples only, in seven turns
- [x] Footer: on phones, the motto starts its own line, as the version can be long
- [x] Lightbox: the caption always stays on one line. It leaves out data that doesn't fit; only a title that is too long by itself ends in dots. Shorter link on phones
- [x] Maintainer has looked at it

## Summary of Changes

Prints in galleries are held by clear tape or staples only; the three drawings of torn tape are gone. The lightbox caption is measured before it is shown and leaves out camera, date, photographer, licence and place, in this order, until it fits on one line. At 390px, 2 of 316 titles on a real site end in dots, at 320px 15. Checked in Chromium only.
