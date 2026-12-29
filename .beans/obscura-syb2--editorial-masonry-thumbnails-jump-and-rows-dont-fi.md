---
# obscura-syb2
title: 'Editorial masonry: thumbnails jump and rows don''t fill from the left'
status: completed
type: bug
priority: low
created_at: 2026-12-19T00:07:18Z
updated_at: 2026-12-28T23:51:26Z
---

The editorial theme's masonry gallery (themes/editorial/templates/base.html, inline layout script; style.css .gallery-grid--masonry) has the two weaknesses fixed for Kiezkicker on feat/kiezkicker-theme (obscura-fbhy):

1. **Jumping while photos load.** Thumbnails carry no width/height, so every card starts at the CSS fallback `grid-row-end: span 40` and is re-measured one by one as its photo loads. CSS grid auto-placement then moves later cards between columns until the last photo is in.
2. **Rows don't fill from the left.** Masonry uses 4px grid rows *with* the theme's row gap between every row, so card heights move in coarse steps (row height + gap). Cards a few pixels apart round to different spans, and auto-placement drops the next card into a seemingly random column, differently per load.

How Kiezkicker solved it (for reference):
- `<img>` gets `width`/`height` (and a ratio custom property) from the 800px variant, so the size is known before load; the script measures immediately, again on image load and on `document.fonts.ready`.
- `themes/kiezkicker/assets/js/gallery-layout.js` places cards itself: shortest column, leftmost when columns are within 24px; `row-gap: 0` with the vertical gap as each card's `margin-bottom`; placement is a pure function `KKMasonry.place` tested in `test/kiezkicker-masonry.test.ts`.

Editorial's thumbnails are plain images (no label tape), so part 1 alone (width/height + measuring right away) may already fix most of it; check part 2 at several widths (3 and 4 columns, 1280-1920px) with photos of mixed aspect ratios.

## Todo
- [x] Reproduce with slow images (on a copy of a real site, 86 photos, at 1440 and 820px)
- [x] Failing test first
- [x] Give thumbnails width/height and measure without waiting for load
- [x] Row placement: left as it is, see below
- [x] Check phones (320px+), grid ↔ masonry toggle, resize
- [x] Docs: Editorial README; the changelog is written with the release

## Summary of Changes

Thumbnails on the gallery, home, tag and location pages carry `width` and `height`. The layout script sizes all cards from them at once and no longer waits for photos to load.

Measured while scrolling with images delayed by 0.6-2s, in Chromium, Firefox and WebKit: 68-164 moves of visible cards before, 0 after. With quick images, cards only moved off-screen before.

**Row placement (point 2) stays as it is.** Tried with Kiezkicker's own placement: the first rows come out the same at 1280, 1440 and 1850px. The gain would be photos trimmed by at most 1px instead of 10px, which isn't worth a new layout script.
