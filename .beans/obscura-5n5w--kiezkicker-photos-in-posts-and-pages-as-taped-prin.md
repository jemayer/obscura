---
# obscura-5n5w
title: 'Kiezkicker: photos in posts and pages as taped prints'
status: completed
type: feature
priority: normal
created_at: 2026-12-19T17:51:35Z
updated_at: 2026-12-19T21:22:23Z
---

Photo cards and Markdown images in .post-body/.page-body look like prints taped onto the page (mock 1). Spec: docs/superpowers/specs/2026-12-19-kiezkicker-taped-prints-design.md. CSS only; no core or editorial changes.

- [x] Print look: no ink border, off-white print edge, soft shadow
- [x] Two torn corner tapes, smaller and inward on phones
- [x] Caption below the print
- [x] Portraits: height cap, print shrinks to photo width, centred
- [x] Plain Markdown images get the print look
- [x] Docs + changelog

## Summary of Changes

- Photo cards and plain Markdown images in posts and pages: no ink box; an off-white print edge (--kk-print, white in Flutlicht too), a soft paper shadow, two torn tape strips across the top corners (--kk-tape-strong), the caption below the print.
- The print and caption centre as one column as wide as the photo; the image height is capped at min(80vh, 44rem), so upright photos become narrower prints. CSS only, no core or editorial changes.
- On phones the tape is smaller and pulled in; no horizontal scroll from 320px (audit clean), checked light and dark.

## Follow-up: transparent pictures

The print edge was a background behind the whole picture, so transparent PNG/WebP areas showed the nearly white print colour, a bright block in Flutlicht. The edge is now an inset box-shadow ring as wide as the padding (background: none, which also clears the base theme's placeholder), for photo shortcodes and plain Markdown images alike. Tape positions and the look of opaque photos are unchanged.

## Follow-up: frosted edge

After the ring, the 0.6rem edge felt too big. Picked mock A of three: a 0.35rem frosted edge (backdrop-filter blur(6px) over color-mix of --kk-paper-light at 55%), the mode's own paper tint, so transparent pictures sit on a frosted sheet in both modes. --kk-print is gone.

## Follow-up: print edge back

Without the bright edge, photos lost their print look in Flutlicht. CSS can't tell transparent pictures apart, so both looks are combined: a 0.4rem bright --kk-print ring (inset box-shadow, token restored) around the frosted, mode-tinted sheet. Photos look like prints in both modes; transparent parts show the sheet.
