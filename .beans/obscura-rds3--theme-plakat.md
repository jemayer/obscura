---
# obscura-rds3
title: 'Theme: Boutique'
status: completed
type: feature
priority: normal
created_at: 2026-12-30T18:37:06Z
updated_at: 2026-12-31T17:46:33Z
---

A fourth built-in theme: modern, calm, but visually strong. The first version was called Plakat.

## Design

- Very large, narrow, heavy headlines and only a few type sizes. One family, Archivo, shipped with the theme
- Calm full-width bands in white, light grey and black, with a lot of space
- One accent colour, a film-box yellow, used sparingly. The strong element is the type
- Photos are never cropped. The grid shows them in rows of equal height, titles below
- Homepage: title, subtitle and intro beside the uncropped hero photo on black, then galleries, new photos and posts, and a black footer
- Photo page: the photo on black, then title, caption and data
- Tags and locations as a wall of large words
- Dark mode, lightbox, grid and masonry like the other themes
- No changes to the core

Alternatives considered: recolouring Editorial (its structure doesn't fit the bands), and a custom theme in `site/themes/` (would not get the shared theme tests).

Merged on 31 December 2026 (#153).

## Todo

- [x] First version, to look at with the example site
- [x] Maintainer's further ideas for the look (type, yellow and the name Boutique are settled)
- [x] Check all page types at 320, 375, 768, 1024 and 1440px, light and dark
- [x] Slow connections in Chromium and WebKit (31 December 2026)
- [x] The current version in Firefox 162, slow connections included (31 December 2026, dark mode)
- [x] Theme tests
- [x] Live demo at obscura.md/demo/boutique/, linked in the README like the other three
- [x] Docs: theme README, theming.md, configuration.md, getting-started.md, content-model.md (homepage text), PRD, README (screenshot), example site.yaml, issue templates

## State after the first version

Checked in Firefox: every page type at 320, 375, 768, 1024 and 1440px with a 60-character word in titles, tags and menu (no sideways scrolling), menu, lightbox, layout switch and dark mode by clicking, and a scratch copy of a real site with 319 photos. The shared theme tests pass.

Not checked yet: Chromium and WebKit, slow connections, keyboard and screen reader use, contrast by measurement.

The homepage lists posts without photos: `post_photos` exists only in the blog index. Showing them there would need a change to the core.

## Tried and dropped: more yellow

Commit `7474a47` on the branch had a yellow footer, yellow labels for the numbers of photos, and yellow for the current page, the chosen layout and hover. Too much and too restless: the look went back to the first version.

## Second version: strips (direction C)

Chosen from three sketches (poster, shop window, film strip) after a review with Impeccable's detector (no violations) and by eye: the homepage repeated the same section four times, and galleries started slowly.

- Homepage: every gallery is a strip that scrolls sideways; the first strip holds the hero and the newest photos. Yellow arrows replace the yellow button
- Gallery, tag and location pages: title and text stay beside the photos
- Lightbox: metadata in a panel to the right, below the photo on narrow windows
- Photos have square corners, because rounded ones cropped them
- The homepage has no grid any more; a hidden element keeps the default layout for `npm run recover`

Still open: Firefox and WebKit, slow connections, theme tests for the strips and the panel

## Third version: one layout, one language for links

- Galleries only as rows of equal height: masonry and its switch are gone, so Boutique, like Newspaper, ignores the layout settings. This replaces the hidden element for `npm run recover` mentioned above
- One rule: text leads somewhere and is underlined, a filled square moves a strip. Outlined buttons and tag pills are gone
- Lightbox: label above value, no tags
- Homepage: gallery titles smaller, a visible link to each gallery, "New photos" as a heading in the first strip

## Fourth version: buttons and tags

- Buttons are filled yellow blocks in headline type, at most one per section (black on the yellow 404 page); tags are quiet grey blocks. Idea for the type from toh.photography; outlines and pills stay out. This replaces the underlined links of the third version
- Homepage text: the column was squeezed on windows wider than about 1600px. It now starts on the same line as the list of posts. Check wide windows (1920, 2560px) too, not only up to 1440px

## Fifth version: back to the first layout, without strips

The strips (direction C, second to fourth version above) are dropped, with the text column beside the photos. The layout is the one of the first version again. Kept from the later versions:

- Yellow buttons in headline type; new: under the mouse, black or white runs through them from the left (at once with reduced motion)
- Lightbox with the data to the right of the photo, below it on narrow windows; label above value, no tags
- Rows of equal height as the only layout, no masonry; tags as quiet grey blocks
- The fix for the homepage text on windows wider than about 1600px

## Sixth version

- Title and place as a white label on the photo under the mouse and on keyboard focus (galleries, new photos, posts, pages); below the photo on touch screens
- Homepage text: first paragraph in headline type on the left, the rest beside it, in the columns of the photo page
- Menu: yellow marker under the mouse. "Open photo page" in the lightbox is a button. No animation on the button in the homepage opening
- [x] Post tags: beside the date below the headline (chosen from three directions), linked where a tag page exists, as docs/theming.md asks
- Buttons change colour at once, no animation (replaces the one from the fifth version). The current page in the menu has no hover

## Seventh version

- Lightbox: text below the photo again, in a roomier band (title, caption and button, then the data in one line, label above value). lightbox.js measures its height for each photo, so it never covers the photo. Short version on small windows; on phones held sideways it stays to the right
- Links in texts get the yellow marker under the mouse; the site title has no hover

## Eighth version

- Photo labels follow the mode: white on dark in dark mode
- Homepage text: both columns start at the same height (measured in pixels), at the edge of the marker if there is one
- Lightbox: data that needs several lines is spread evenly (text-wrap: balance)

## Ninth version

- Lightbox data in two fixed rows with common columns (photographer, date, location, license; camera, lens, settings), on wide windows beside title, caption and button. Replaces text-wrap: balance from the eighth version, which left one item alone in the second row in the maintainer's browser
- Homepage text and lightbox also checked in WebKit
- [x] Homepage text stays left-aligned (justified text compared and dropped)

## Tenth version

- Lightbox text on one line grid: title and button on top; below, caption and two lists (photo, gear) start on the same line, label and value side by side as on the photo page. Columns keep their place from photo to photo. Replaces the two rows of the ninth version
- Captions are cut after six lines in the lightbox (not on phones held sideways, where the text scrolls); the photo page has all of it

## Footer

- Two columns with one left edge each: title with the copyright line directly below, social icons under them; menu, and the line about Obscura under it

## Firefox

- The blog list ran into the footer: Firefox made it too short with subgrid. Now a plain grid, with rows and columns set in the template
- Checked after that: 17 pages at six widths against Chromium, lightbox in ten window sizes, hovers, photos on a slow server. Nothing else found

## Lightbox stays black

Decided by the maintainer on 31 December 2026: black in light mode too, like the hero and the photo page, although the lightbox of the other themes follows the page background.

## Eleventh version

- Dark mode wipe: the new mode floods the page from the button (view transition, 0.65 s). At once with reduced motion and in browsers without view transitions
- Posts and pages: column 52rem instead of 44rem, text up to 22px (chosen from 20, 21 and 22px). Narrow photos are centred, with the same space above and below
- Tried and dropped: other fonts for texts (Instrument Sans, Familjen Grotesk, Barlow Semi Condensed, Bricolage Grotesque, Newsreader). Archivo stays

## Twelfth version

- Opening with one or two photos edge to edge, title and button below (chosen from five openings and about 25 pairs). Uses the list in `hero_image` (obscura-ymqx)
- The homepage text always has its own band
- Footer: copyright line closer to the title
- [x] Take new screenshots for docs/assets/boutique-01.jpg and update their alt texts in README.md, docs/theming.md and the theme README

## Thirteenth version

- Quotes are marked line by line in yellow, the source stands on a label below (obscura-42ds). Chosen from about 20 styles, among them boxes, a black band and a second font (Bodoni Moda)
- `<u>` has a thick yellow line under the words instead of the full marker, which now belongs to the quotes. Links and their hover stay
- Quotes above a gallery and on the gallery overview stay plain text
- Blog list: the photos below the newest post fill equal 3:2 tiles, enlarged by 10% (chosen from five crops; centring uncropped photos still looked uneven). The enlargement cuts off the transparent margin of screenshots. Decided by the maintainer: the blog overview is the one exception from "never cropped"
- A quote or photo at the end of a text adds no space below

## Keyboard, screen reader, contrast

Checked on 31 December 2026 with the maintainer's site, light and dark, 390 and 1440px, in Chromium:

- axe-core 4.14 on 12 pages, the open menu and the lightbox: nothing left. Texts have a contrast of at least 6.2:1
- Tabbed through 9 page types: order, skip link, menu and lightbox (Escape returns to the photo) work
- Found and fixed: the focus ring had the colour of the text, so it was invisible around yellow buttons on black and in the lightbox in light mode, and weak on the 404 page. It now depends on the background (`--bq-focus`)
- Found and fixed: the lightbox had no name for screen readers, didn't say that it covers the page, and was silent when the photo changed
- Not done: listening with a real screen reader. The lightboxes of the other three themes have no name either

## Summary of Changes

Boutique is the fourth built-in theme (#153), with a live demo linked in the README. It brought two additions to the core: two photos in `hero_image` (obscura-ymqx) and the marked source of a quote (obscura-42ds). Not tried with a real screen reader.
