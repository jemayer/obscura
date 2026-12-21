---
# obscura-jwxp
title: 'Untitled photos: place and date as image description instead of the file name'
status: todo
type: feature
created_at: 2026-12-21T19:47:58Z
updated_at: 2026-12-21T19:47:58Z
---

Every built-in theme falls back to the file name for an untitled photo's image description (`alt`), so a screen reader says "p04" or "DSC_1234". Place and date say much more: "Montreal, 24 August 2024".

Fallback for `alt`, in this order: title, then place and date (either one alone if only one is known), then the file name as last resort.

Newspaper already has the place-and-date logic (`placedate()` in `partials/caption.html`). Editorial and Kiezkicker would need the same. Worth deciding whether the fallback belongs in the core (one filter or a computed field) rather than in three themes.

Applies to every `<img>` of a photo: gallery grids and spreads, photo pages, hero, latest pictures, tag and place pages, post photo cards (core markup in `src/rendering.ts`), and the lightbox.

## Todo

- [ ] Decide: core filter/field or per theme
- [ ] Tests: untitled photo with place and date, with one of them, with neither
- [ ] All three built-in themes and the core photo cards
- [ ] Changelog
