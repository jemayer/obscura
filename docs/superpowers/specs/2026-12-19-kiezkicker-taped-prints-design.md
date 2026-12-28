# Kiezkicker: photos in posts and pages as taped prints

Status: implemented (#27), 2026-12-19.

## Why

Photos embedded in blog posts and pages (the `{{< photo >}}` photo cards and
plain Markdown images) sit in a hard ink-bordered box with a hard offset
shadow. It reads as a UI card, not as a picture stuck onto a fanzine page.

## Goal

The photos look like prints taped onto the page (mock 1, chosen by the
maintainer).

- **The print:** no ink border. The photo sits on a thin off-white print
  edge, about 0.6rem, with a soft paper shadow instead of the hard offset.
- **The tape:** two large strips run diagonally across the top corners
  (about 7.5×2.1rem, ±38°). The tape is beige so it shows on white, has
  torn ends, and sits a little over the print.
- **The caption:** it sits below the print, on the page. The title is a
  label-maker strip, as today; place and camera follow as a typewritten
  line beside it, wrapping on phones.
- **Phones:** from 60em down the tape is smaller (about 4.5×1.6rem) and
  moves inward, so nothing reaches past the screen edge.
- **Flutlicht:** the print edge stays off-white, because a print is
  white in the dark too. The tape uses its own tokens for light and
  dark.
- **No tilt:** photos stay level and the image is never transformed or
  filtered, as for all large Kiezkicker photos.

## Scope

- **Applies to:** `.post-body` and `.page-body` (blog posts, About and
  other pages).
- **Photo cards:** both `.photo-card` (shortcodes) and plain Markdown
  images (`p:has(> img)`) get the print look. Plain images have no
  caption.
- **Width:** landscape photos keep today's wide break-out width.
- **Portrait photos:** the core markup carries no image size, so CSS
  cannot tell portrait from landscape. A CSS-only rule handles it
  instead: the image height is capped (about `min(80vh, 44rem)`), and
  the print shrinks to the photo's width and centres. A portrait photo
  therefore becomes a narrower, centred print, as in the mock, with no
  core change.
- **The lightbox and the photo detail page are unchanged.**

## Non-goals and constraints

- No change to core or to `themes/editorial/`. CSS only, in
  `themes/kiezkicker/assets/css/style.css`.
- Responsive from 320px up, no horizontal scroll, AA contrast for the
  caption text.

## Approaches considered

1. **Print with two corner tapes:** chosen.
2. **Polaroid:** smaller photos, tilted, caption in the frame.
3. **Bare photo with four tapes:** the tape covers the photo corners, no
   shadow.

## Left to the builder

- **Exact tape and shadow values:** taken from mock 1
  (`$S/mocks/gen2.py`, `COMMON` and `V1`).
- **Tests:** static CSS scans in the existing style.
- **Docs:** a `docs/theming.md` bullet and the CHANGELOG.
