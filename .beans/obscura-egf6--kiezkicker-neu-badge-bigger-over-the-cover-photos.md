---
# obscura-egf6
title: 'Kiezkicker: NEU! badge bigger, over the cover photo''s corner'
status: completed
type: task
created_at: 2026-12-21T21:13:49Z
updated_at: 2026-12-21T21:13:49Z
---

The NEU! sticker on the Kiezkicker front page sat almost entirely inside the hero photo and looked timid.

Placed by the rules of cover stickers: about a third off the photo, reaching up more than sideways (there is room above, only the sheet's gutter beside), always on the paper, clear of the price line, the same at every width. 9.5rem instead of 8rem, lettering tilted 16° instead of 12°. Only the lettering is rotated (a circle looks the same turned), so the badge's box never widens the page.

## Summary of Changes

- `themes/kiezkicker/assets/css/style.css`, `templates/homepage.html`: new size, placement and tilt; inner `.kk-cover__new-text` carries the rotation.
- `docs/assets/kiezkicker-01.jpg` retaken.
- Checked: no horizontal overflow on any page at any width, both modes; phones unchanged (no sticker).
