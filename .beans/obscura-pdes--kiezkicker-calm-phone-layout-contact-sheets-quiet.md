---
# obscura-pdes
title: 'Kiezkicker: calm phone layout (contact sheets, quiet zine)'
status: completed
type: feature
priority: normal
created_at: 2026-12-19T22:06:27Z
updated_at: 2026-12-19T22:48:51Z
---

Below 48em, make Kiezkicker calm and photo-first. Spec: docs/superpowers/specs/2026-12-19-kiezkicker-mobile-design.md, plan: docs/superpowers/plans/2026-12-19-kiezkicker-mobile.md.

- [x] Baseline screenshots (768/1280, light/dark)
- [x] Contact sheets for photo grids (390px probe: 0 overlaps, 0 crops in masonry, reading order kept, lightbox opens with title on tap; one-photo location page checked)
- [x] Front page: hero edge to edge, typed caption
- [x] Photo page: frameless photo, plain data list
- [x] Blog index: calm lead photo, flat stickers
- [x] Pixel compare, boundary, overflow audit, Editorial guard, docs

## Summary of Changes

Below 48em Kiezkicker gets calm: one appended phone section in style.css (no !important), plus the --kk-contact token.

- Photo grids are two-column contact sheets edge to edge on a dark strip labelled Kontaktbogen; bare prints, 4px gaps, masonry uncropped; a single photo gets the whole sheet.
- Cover hero edge to edge, NEU! hidden, cut-outs become one typed caption line.
- Photo page: frameless photo with one strip of tape, index card as a plain list (every field name kept, Tags label visible), no stamp, flat stickers.
- Blog index: lead photo frameless with tape, flat stickers.
- Thumbnail sizes now ask for 50vw below 64em (phones were fetching 100vw).
- Cover light cut-out font size moved off !important (desktop identical).
- Proof: 48 screenshots at 768/1280 light/dark identical to the baseline; overflow audit clean at 320/360/390/767; masonry and lightbox probe; Editorial untouched. Docs: theming.md, CHANGELOG.

## Film edge (follow-up)

The contact sheet is edged like 35mm film: sprocket holes at film scale top and bottom, amber edge print (KONTAKTBOGEN, KIEZ 400) along the top, a DX-style code along the bottom, fine grain, and a frame number on every print (CSS counter, reading order). New token --kk-edge-print. Chosen from three rounds of mocks (A2b). Desktop/tablet screenshots still identical to the baseline.
