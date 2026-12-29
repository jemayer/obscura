---
# obscura-jwxp
title: 'Untitled photos: place and date as image description instead of the file name'
status: completed
type: feature
priority: normal
created_at: 2026-12-21T19:47:58Z
updated_at: 2026-12-29T22:03:18Z
---

Every built-in theme falls back to the file name for an untitled photo's image description (`alt`), so a screen reader says "p04" or "DSC_1234". Place and date say much more: "Montreal, 24 August 2024".

Fallback for `alt`, in this order: title, then place and date (either one alone if only one is known), then the file name as last resort.

Newspaper already has the place-and-date logic (`placedate()` in `partials/caption.html`). Editorial and Kiezkicker would need the same. Worth deciding whether the fallback belongs in the core (one filter or a computed field) rather than in three themes.

Applies to every `<img>` of a photo: gallery grids and spreads, photo pages, hero, latest pictures, tag and place pages, post photo cards (core markup in `src/rendering.ts`), and the lightbox.

## Todo

- [x] Decide: core filter/field or per theme
- [x] Tests: untitled photo with place and date, with one of them, with neither
- [x] All three built-in themes and the core photo cards
- [x] Changelog: written at release time, from the commits

## Decision (2026-12-29)

One core filter, `photoalt`, for all three themes, the post photo cards and `responsiveimg`.

New sidecars get `title: Untitled`, so photos with an empty title are rare (none of 319 on the real site, but 160 are "Untitled"). "Untitled" stays a real title and is kept; place and date are added to it:

- real title: the title, unchanged
- "Untitled" with place and/or date: "Untitled. New York City, USA, 23 August 2026."
- empty title with place and/or date: "New York City, USA, 23 August 2026."
- neither place nor date: "Untitled", or the file name if the title is empty

Only the image description changes, not the visible title.

## Summary of Changes

- `src/photo-alt.ts`: the rule, as the template filter `photoalt`. Used by all three themes, the photo cards in posts and `responsiveimg`; the lightbox takes it from the image.
- `responsiveimg` no longer falls back to the caption, and shows the bare file name instead of `gallery/file`.
- The theme contract test checks every page of every theme with an untitled photo.
- An optional description written by the photographer: obscura-5o93.
