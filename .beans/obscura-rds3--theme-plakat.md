---
# obscura-rds3
title: 'Theme: Boutique'
status: in-progress
type: feature
priority: normal
created_at: 2026-12-30T18:37:06Z
updated_at: 2026-12-30T18:56:21Z
---

A fourth built-in theme: modern, calm, but visually strong. The first version was called Plakat.

## Design

- Very large, narrow, heavy headlines and only a few type sizes. One family, Archivo, shipped with the theme
- Calm full-width bands in white, light grey and black, with a lot of space
- One accent colour, a film-box yellow, where it means something: the footer, the current page, the chosen layout, numbers of photos, links on hover, highlighted text
- Photos are never cropped. The grid shows them in rows of equal height, titles below
- Homepage: title, subtitle and intro beside the uncropped hero photo on black, then galleries, new photos and posts, and a yellow footer
- Photo page: the photo on black, then title, caption and data
- Tags and locations as a wall of large words
- Dark mode, lightbox, grid and masonry like the other themes
- No changes to the core

Alternatives considered: recolouring Editorial (its structure doesn't fit the bands), and a custom theme in `site/themes/` (would not get the shared theme tests).

Local branch only for now: not pushed until the maintainer says so.

## Todo

- [x] First version, to look at with the example site
- [x] Maintainer's feedback on the look, and the final name (Boutique, more yellow)
- [ ] Check all page types at 320, 375, 768, 1024 and 1440px, light and dark
- [ ] Slow connections in Chromium, Firefox and WebKit
- [ ] Theme tests
- [ ] Docs: theme README, theming.md, configuration.md, getting-started.md, PRD, README (screenshot), example site.yaml, issue templates

## State after the first version

Checked in Firefox: every page type at 320, 375, 768, 1024 and 1440px with a 60-character word in titles, tags and menu (no sideways scrolling), menu, lightbox, layout switch and dark mode by clicking, and a scratch copy of a real site with 319 photos. The shared theme tests pass.

Not checked yet: Chromium and WebKit, slow connections, keyboard and screen reader use, contrast by measurement.

The homepage lists posts without photos: `post_photos` exists only in the blog index. Showing them there would need a change to the core.
