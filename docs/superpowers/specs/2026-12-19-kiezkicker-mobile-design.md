# Kiezkicker on phones: quiet zine, contact-sheet galleries

Status: draft for approval · 2026-12-19 · branch `feat/kiezkicker-mobile`

## Why

Kiezkicker looks extraordinary on desktops and tablets, but on phones it is too noisy. Measured on the demo site at 390px:

- **Thumbnails:** every one gets the full desktop treatment: an ink frame, white paper, two strips of tape, a slight tilt and two label strips. That stack of five accents per photo takes about a quarter of the screen width, and fewer than three photos fit on a screen.
- **Tilt:** 6–13 tilted elements per page. Tilt reads as playful with room around it and as restless in one narrow column.
- **Photo page:** the photo fills 9% of the page (293×196px), framed and taped. Below it sit an index card with lined paper, tilted stickers and a date stamp. The decoration outweighs the photo.
- **Front page:** 4.5 screens long, and every recent shot comes in a full frame.

The problem is not any single element: each is designed for a page with room, and on a phone every photo gets all of them at once.

## Goal

Make Kiezkicker calm and photo-first on phones while it stays recognisably Kiezkicker. The maintainer picked a mix of two mocked directions:

- **Contact sheet (B) for every photo grid:** dense two-column sheets, no captions, edge to edge.
- **Quiet zine (A) for everything else:** the same zine with the volume down. There is one accent per element instead of five, nothing is tilted, and captions are typewritten.

The mocks live in the scratch demo (`/mockm/A-*.html`, `/mockm/B-*.html`). They are a direction, not a pixel spec.

## Non-goals and anti-goals

- **Non-goals:**
  - no change at 48em (768px) and wider: tablets and desktops keep the current look exactly;
  - no change to Editorial;
  - no change to the core, the JavaScript or the image pipeline;
  - no new fonts or tokens beyond the ones named below.
- **Anti-goals,** which would make this a failure even if it works:
  - photos cropped in masonry;
  - grids that lose their reading order (left to right, then down);
  - metadata that disappears from the photo page;
  - horizontal scrolling at 320px;
  - a phone layout that no longer looks like the same theme.

## Constraints

- **"Phone" means below 48em,** the same breakpoint where the burger menu takes over (`@media (max-width: 47.999em)`). Everything in this design lives inside that query. That includes the 40–48em range, which today shows two framed columns.
- **The theme stays responsive** from 320px, in light and Flutlicht.
- **Photos are never filtered, recoloured or transformed.** This is pinned by the existing test "never transforms or filters photos".
- **Both gallery layouts take their columns from CSS,** and `gallery-layout.js` reads the column count from the computed `grid-template-columns`. Setting two columns in CSS is therefore enough; the masonry script places the cards in reading order.
- **Prettier must not run on Nunjucks templates.**

## Approaches considered

1. **A, quiet zine everywhere:**
   - one column of wide photos, each with a single tape strip and a typewritten caption line;
   - the index card as a plain list.
   - Calm and close to the desktop character, but galleries stay long (about 2.5 photos per screen).
2. **B, contact sheet everywhere:**
   - every photo grid becomes a dense two-column sheet;
   - the photo page collapses its metadata into a few typed lines without field names;
   - the front page hero goes full width and the intro is cut to one paragraph.
   - The most photo-first, but the zine feeling shrinks to the headlines, and hiding field names and intro text loses information.
3. **The mix (chosen):** B where people browse (photo grids), A where people read (front page, photo page, blog). Browsing gets density, reading gets calm, and nothing is hidden.

## The design

### 1. Photo grids become contact sheets (B)

This covers every `.gallery-grid` on gallery pages, the front page's recent shots, tag pages and location pages.

- **Two columns, edge to edge:**
  - the grid breaks out of the content padding (`margin-inline: calc(-1 * var(--space-lg))`);
  - it sits on a dark strip with 4px gaps and 4px padding;
  - the strip colour is the same dark brown in light and Flutlicht (mock: `#16110d`), a new token `--kk-contact`.
- **The two layouts keep their meaning:**
  - masonry (the default) shows every photo uncropped in its own ratio;
  - grid shows even 3:2 tiles, as it does today.
  - The layout toggle stays and works.
- **No frame, paper, tape, tilt or shadow on the thumbnails,** and no caption labels (`.kk-thumb__labels` hidden). The title stays as the image's `alt` text and in the lightbox, and the photo page shows everything.
- **A small typed label on the strip:** "Kontaktbogen" in the stamp font, light on dark. It must not take part in grid placement, because masonry places cards explicitly from row 1: use an absolutely positioned pseudo-element with matching top padding on the strip, or an element outside the grid. Whether to add a photo count is the builder's call. Tag and location pages already show the count in their title, and galleries in the front page's contents.
- **The masonry gap:** masonry cards carry their vertical gap as `margin-bottom` (2.75rem today), measured by the script. On phones it becomes 4px, so the sheet stays tight.

### 2. Front page (A)

- **Unchanged:** the masthead, the issue line, the subtitle line, the contents list and the intro.
- **Builder's call:** the intro keeps its text-marker highlights (the `<u>` in the author's Markdown is content). Its size may come down slightly for phones.
- **Hero:**
  - the photo goes full width, edge to edge, breaking out of the content padding as in direction B (`margin-inline: calc(-1 * var(--space-lg))`);
  - no frame, shadow or tilt on the photo;
  - the "NEU!" sticker hidden;
  - the two cut-out headlines (title, place and year) become one typewritten caption line under the photo, aligned with the text column rather than the edge of the screen: "Antifa Area · Hamburg, Germany, 2021", with the title in ink and the rest dimmed.
- **Recent shots** follow section 1, the contact sheet.

### 3. Photo page (A)

- **The photo:** full width of the content column, with no frame, paper or shadow, and one strip of tape kept at the top.
- **The title** scales down to about 1.9rem.
- **The index card stays a list with field names,** without the card look:
  - no paper, lined background, border, shadow or tilt;
  - rows separated by thin dashed rules;
  - "Karteikarte · Foto" as a small typed heading;
  - the date stamp hidden.
- **Tags** stay stickers, but flat: no tilt, no shadow.
- **"Referenced in" and the back link** stay unchanged.

### 4. Blog index and posts (A, light touch)

- **Lead story photo:** no frame and no tilt, one strip of tape kept.
- **Tag stickers** on the lead and in the contents list lie flat: no tilt, no shadow.
- **Unchanged:** the numbered contents, post pages (the taped prints are already calm, with smaller tape on phones), headings and the 404 page.

### 5. Out of scope for this round

- **Tag and location indexes** (the sticker walls), the header and footer, and the lightbox stay as they are. If the sticker walls still feel loud afterwards, they get their own ticket.

## Verification

- **Static CSS tests** in `test/kiezkicker.test.ts`, in the existing style: the rules exist inside the phone media block, and none of them leaks outside it.
- **Desktop unchanged:** full-page screenshots at 1280px and 768px of every page type before and after must be identical pixel for pixel, compared with ImageMagick `compare`. This is the guard for "tablet and desktop untouched". The footer prints the build time, so hide that line (for example with an injected style) in both runs before comparing.
- **Editorial unchanged:** `git diff main -- themes/editorial` is empty, and the existing Editorial guard test passes.
- **Playwright overflow audit** at 320, 360, 390 and 767px on all page types, in light and Flutlicht.
- **Masonry order:** at 390px the cards' column and row placement reads left to right, and no masonry thumbnail is cropped: the rendered ratio equals the photo's ratio.
- **Screenshots** of the front page, a gallery, a photo page and the blog index in both modes, for the maintainer.
- **Docs:** the Kiezkicker section in `docs/theming.md` gets a line on the phone layout, and the CHANGELOG entry under Unreleased mentions it.

## What is left to the builder

- **Exact sizes and spacing:** tape size, caption type size, the title size on the photo page.
- **The contact-sheet label:** how it is attached, and whether it carries a count (see section 1).
- **The selector strategy** for undoing the desktop frame inside the phone query: prefer selectors that win by matching the existing ones plus the media query, not `!important`.
