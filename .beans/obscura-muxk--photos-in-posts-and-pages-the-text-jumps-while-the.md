---
# obscura-muxk
title: 'Photos in posts and pages: the text jumps while they load'
status: todo
type: bug
created_at: 2026-12-29T10:00:31Z
updated_at: 2026-12-29T10:00:31Z
---

Found while measuring obscura-v6x6: photos embedded in posts and pages with the `photo` shortcode reserve no space until they load, in all three built-in themes, so the text below them jumps. Newspaper's photo page has the same problem.

Measured on a copy of a real site (the photo never arrives, compared with the loaded page; Chromium, Firefox, WebKit):

| Where | Themes | Desktop 1440px | Phone 390px |
|---|---|---|---|
| Photo in a post or page, each | all | about 500-1290px | about 220-540px |
| Photo page | Newspaper; Chromium and Firefox only | 765px | 240-540px |

The photos load lazily, so on a quick connection they are often there before you scroll to them.

## Cause

- `renderPhotoCard` in `src/rendering.ts` writes `<img>` without `width` and `height`. `responsiveImg` in `src/responsive.ts` (the `responsiveimg` filter, used by no built-in theme) doesn't either.
- **The attributes alone are not enough everywhere.** Newspaper (`.photo-card img`, `.photo-detail__image img`) and Kiezkicker (`.photo-card__image img`) use `width: auto` with a `max-height`, so that a portrait photo isn't cropped and the frame fits it. With `width: auto`, Chromium and Firefox reserve nothing for a photo that hasn't loaded, even with the attributes: Newspaper's photo page has them and still jumps.
- Editorial uses `width: 100%; height: auto`, so there the attributes should do.

## Idea

Give the photo's ratio to the CSS (like `--kk-ratio` on Kiezkicker's thumbnails) and set the width from it, e.g. `width: min(100%, 80vh * ratio)`. Not tried yet.

## Tasks

- [ ] Failing tests first
- [ ] `width` and `height` in `renderPhotoCard` and `responsiveImg`
- [ ] Newspaper and Kiezkicker: reserve the space despite `width: auto`; the loaded page must look the same, for landscape, portrait and small photos
- [ ] Custom themes: unchanged look with the new attributes (`height: auto` on `img` is needed, or photos are distorted); note for the changelog
- [ ] `npm run recover` still turns photo cards back into shortcodes
- [ ] Measure again in all three engines
- [ ] Docs: `docs/theming.md`
