# Kiezkicker Theme — Design Spec

- **Date:** 2026-12-18
- **Status:** Implemented (#27)
- **Ticket:** `obscura-fbhy` (answers the old draft `comagen-9hw1`, "Ideation for additional themes")
- **Mockup:** `.superpowers/brainstorm/29931-1797632835/content/zine-v2.html`
  (local only, not committed; approved by the maintainer). It differs from
  `zine-first-look.html` in the same folder only by the index card heading.
  Where the mockup and this spec disagree, the spec wins; in particular the
  mockup's German EXIF labels ("Kamera", "Objektiv", …) are replaced by
  editorial's English labels (see the recovery contract).

## Summary

Add Obscura's second built-in theme, `themes/kiezkicker/`: a photography
portfolio dressed as a 90s/2000s fanzine from Hamburg's Kiez. Paper,
photocopy, packing tape, label-maker tape, typewriter, a bit of punk. The
look is inspired by the St. Pauli theme of the maintainer's playground page
(<https://jemayer.github.io/playground-qwen4-splash/>, press `t` until the
theme toggle shows a ball), carried over to a whole portfolio site.

Kiezkicker is the first theme besides `editorial`. Building it is also meant
to expose the edges of the theme system and close them with tests that run
against every built-in theme.

## Why

- Obscura ships one theme. A second, clearly different one shows what the
  theme system can do and gives users a real choice.
- The maintainer wants this look for its own sake: it's fun, and it's local
  (Hamburg, St. Pauli).
- Every test today assumes `editorial`. A second theme is the moment to make
  the tests theme-agnostic, so a third theme costs less.

## Goals

- A complete built-in theme that a user activates with `theme: kiezkicker`
  in `site/config/site.yaml`, with no other configuration.
- Every page type Obscura renders has a Kiezkicker look (see
  [Page by page](#page-by-page)).
- **Fully responsive.** Every page works on phones, tablets and desktops
  (see [Responsive](#responsive)). The maintainer's rule: *all* Obscura
  themes must be responsive; this is not optional polish.
- Sites built with Kiezkicker can be recovered with `npm run recover` just
  like editorial sites.
- A test suite that builds the sample site with **every** built-in theme and
  checks the theme contract, so future themes get the same checks for free.

## Non-goals

- **Theme inheritance.** Considered and rejected (see
  [Approaches](#approaches)). Kiezkicker is a self-contained theme.
- Theme settings in `site.yaml` (e.g. `theme_options:`). Kiezkicker has no
  switches; users who want changes override it in `site/themes/kiezkicker/`.
- Changes to editorial's look.
- Internationalisation. Theme labels are hard-coded in the templates (see
  [Language](#language)).
- Changing photo cards from shortcodes (`{{< photo "…" >}}`). Their markup
  comes from `src/rendering.ts`; Kiezkicker styles them with CSS only.

## Anti-goals

The theme fails, even if it technically works, if:

- **Photos get filtered.** No sepia, halftone, grain, blend modes or tilt on
  the photo itself on photo pages and in the lightbox. It's a photo site. The
  zine look lives *around* the photos. (Thumbnails may sit on tilted "paper",
  see the gallery section, but the image pixels are untouched.)
- **It turns chaotic.** House rule carried over from the playground CSS:
  "consistent, not chaotic". Rotation, tape and stickers are decoration; body
  text, captions and EXIF values stay straight and readable.
- **It uses the club's identity.** No FC St. Pauli crest, no skull and
  crossbones, not the club's name in the theme or its texts. The playground
  used the crest with permission for a non-commercial page only; Obscura is
  MIT-licensed and may be used commercially. The nod comes from the colours,
  the ⚽, and the name "Kiezkicker" (a common nickname for the club's
  players).
- **Recovery breaks.** A Kiezkicker site that `npm run recover` can't read
  is a regression, not a style choice.
- **It only works on desktop.** A page that scrolls sideways, cuts off
  text, hides navigation or needs hover on a phone is broken.
- **It phones home.** No Google Fonts or other third-party requests; fonts
  ship with the theme (GDPR).

## Constraints

### Theme system as it is today

- One theme per site, resolved from `site/themes/<name>/` first, then
  `themes/<name>/` (`src/theme.ts`).
- The Nunjucks loader only searches the active theme's `templates/`
  (`src/rendering.ts:56`; the code comment there mentions "fallback base
  templates" that don't exist). A theme must provide every template the
  build renders: `homepage.html`, `gallery-index.html`, `gallery.html`,
  `photo.html`, `blog-index.html`, `blog-post.html`, `page.html`,
  `tag-index.html`, `tag.html`, `location-index.html`, `location.html`,
  `404.html`, `feed.xml`, `sitemap.xml`.
- `assets/` is copied to `dist/assets/theme/`. PhotoSwipe itself is copied by
  core to `dist/assets/vendor/photoswipe/`; the theme provides the glue
  (`lightbox.js`) and caption styling.
- Data, routes, image sizes (`images.breakpoints`) and the gallery layouts
  (`grid`, `masonry`) are fixed by core and config, not by the theme.

### Contracts Kiezkicker must keep

1. **Generator tag (ADR-015).** `base.html` emits
   `<meta name="generator" content="Obscura {{ build_timestamp }}" data-theme="{{ site.theme }}" data-version="{{ obscura_version }}">`.
2. **Recovery hooks.** The recovery parsers (`src/recover/*.ts`) find
   content by these selectors. Kiezkicker keeps every one of them with the
   same meaning and the same text content. It may *add* elements and classes
   around them; it may not rename, remove or restructure them in a way that
   changes what the selector returns.

   | Page | Selectors |
   |---|---|
   | every page | `meta[name="generator"]`, `meta[name="description"]`, `meta[property="og:url"]`, `title`, `header .site-title`, `header .site-title a`, `.site-title__separator`, `.site-title__subtitle`, `nav.site-nav > a[href]`, `footer .site-credit`, `footer .social-links a[href]` |
   | homepage | `img.hero__image`, `.hero__subtitle`, `section.homepage-intro` |
   | gallery index / gallery | `.gallery`, `.gallery-content`, `.page-subtitle`, `h1`, `a` |
   | photo page | `.photo-detail__title`, `.photo-detail__image img`, `.photo-detail__caption`, `.photo-meta__label`, `.photo-meta__value`, `a.tag`, `time` |
   | blog post | `article`, `h1`, `time`, `.post-body`, `.post-list__tags .tag` |
   | simple page | `main.page, main`, `h1`, `.page-body` |
   | posts and pages | `div.photo-card` (from core, unchanged) |

   The builder should re-derive this list from `src/recover/` when starting;
   the parsers are the source of truth, this table is a snapshot.

   Three consequences worth calling out:
   - **Photo metadata labels are part of the contract.** `parse-photo.ts`
     finds each value by the exact text of its `.photo-meta__label`:
     `Date`, `Camera`, `Lens`, `Settings`, `Location`, `Photographer`,
     `License`, `Tags`, then takes the `.photo-meta__value` in the same
     parent. Kiezkicker uses these English labels verbatim and keeps each
     label/value pair in one parent element. This is also why the EXIF
     labels are English (see [Language](#language)).
   - The **ransom-note site title** is styled per letter, but the text of
     `header .site-title a` must still read exactly as `site.title` (plus
     separator and subtitle). Wrap letters in spans with no whitespace
     between them, or generate the effect in CSS.
   - The **"Karteikarte · Foto"** index card on the photo page is built
     from the existing `.photo-meta__label` / `.photo-meta__value` pairs,
     restyled; it doesn't replace them with new markup.

## Approaches

Three ways were considered:

- **A. Copy editorial and reshape it (chosen).** Copy all templates and
  assets into `themes/kiezkicker/`, then rework them. The only core change is
  passing the gallery list to the homepage.
  *Trade-off:* a few templates stay near-identical to editorial apart from
  styling hooks (`feed.xml`, `sitemap.xml`, `page.html`, `blog-index.html`),
  so some fixes must be made in both themes. (`tag-index.html` and
  `location-index.html` are redesigned as sticker walls, see below.) In exchange the themes are fully independent: a change to
  editorial can never silently change Kiezkicker.
- **B. Theme inheritance (`extends: editorial` in the manifest).** Missing
  templates fall back to editorial through Nunjucks' list of search paths.
  Less duplication and reusable for user themes, but more core work, a new
  ADR, and a coupling between themes.
- **C. Entirely new markup, with per-theme recovery parsers.** Most design
  freedom, but large changes in recovery and no shared test suite.

**The maintainer picked A**: B is more complex and more error-prone, and
fully independent themes are worth the duplication. C was dropped early
because it works against recovery and the shared tests. The duplication risk
of A is covered by the all-themes test suite (below).

## Design

### Identity

- **Name:** `kiezkicker`. `manifest.yaml`:
  `name: kiezkicker`, `description:` along the lines of "A 90s Kiez
  fanzine: paper, tape, label maker and typewriter", `version: "1.0.0"`,
  `author: Obscura`.
- **Colours** (from the playground):
  paper `#f6f3ed`, light paper `#fffdf8`, ink `#3f3125`, dim ink `#7a6753`,
  brown `#604734`, red `#e2001a`, rule `#cfc5b4`.
  Red is reserved for stamps, stickers, highlights, selection and the active
  menu marker.
- **House rules:** sharp corners, 2px ink borders, hard offset shadows
  without blur (`5px 5px 0` at ~24% ink), rotation only on decorative
  elements and on the paper of thumbnails.
- **Fonts**, self-hosted in `assets/fonts/` with their licence files:
  - Anton — headlines, masthead, cut-out blocks, stickers
  - Special Elite — typewriter labels, index card, issue line
  - Courier Prime — body text
  - Stardos Stencil — stamps
  All four are on Google Fonts under open licences (OFL; the builder
  confirms each licence and ships the licence text next to the font files).
  Subset to Latin incl. German umlauts; `woff2` only; `font-display: swap`.
- **Texture:** photocopy speckle (fine dot pattern) and slightly darker page
  edges, on the paper only, via a pseudo-element with
  `pointer-events: none`. Never over photos.

### Language

English where visitors need to read something (navigation labels from the
config, EXIF field labels, buttons, "photos", "All galleries"), German as
decoration: "Ausgabe", "gegen Spende", "Karteikarte · Foto", "NEU!",
"Inhalt", "Abseits!", stamp texts. Users who want a different mix override
the templates in `site/themes/kiezkicker/`.

### Site frame (`base.html`)

- **Barrier-tape stripe** (brown / paper / red / paper diagonal) at the very
  top and bottom of the page.
- **Header:** ransom-note site title (each letter a different cut-out:
  font, background, rotation; the pattern is deterministic, cycling through a
  fixed set by letter position, not random per build or visit), the site
  navigation, and the theme toggle.
- **Active menu item:** hand-drawn marker circle in red around it.
- **Theme toggle:** a ⚽ button. Dark mode is called "Flutlicht" (floodlight)
  in its label/tooltip. Same behaviour as editorial: follows
  `prefers-color-scheme`, remembers the user's choice.
- **Rules:** a double ink rule under the header and between sections.
- **Footer:** keeps `.site-credit` and `.social-links`; may add a small
  "Kopiert, getackert, verteilt." line.

### Dark mode: "Flutlicht"

Dark brown-black "night paper", light warm text, brown lightened for
contrast, red stays red. Tape and stickers adapt; photos untouched. All
colour pairs meet WCAG AA for text.

### Page by page

**Homepage** — the cover of an issue, followed by its first pages:

```
┌ barrier tape ─────────────────────────────────┐
│ ObScUrA (ransom)     Start  Photography  … ⚽ │
├═══════════════════════════════════════════════┤
│ OBSCURA!                       Ausgabe 12/2026│
│ subtitle                          gegen Spende│
│ ┌─────────── hero photo ──────────┐ (NEU!)    │
│ │ ▇SPIRAL▇                        │           │
│ │ ▇Rödingsmarkt, 2021▇            │           │
│ └─────────────────────────────────┘           │
│ 01 Hafenkante · 24   02 Beton · 17   03 …     │
├═══════════════════════════════════════════════┤
│ intro text (index.md), typewritten            │
├═══════════════════════════════════════════════┤
│ ▇RECENT SHOTS▇            [grid|masonry] All →│
│  [pasted] [pasted] [pasted]  + label tape     │
└ barrier tape ─────────────────────────────────┘
```

- **Masthead:** `site.title` in large Anton with a red "!"-style accent,
  `site.subtitle` below (keeps `.hero__subtitle`).
- **Issue line:** "Ausgabe MM/YYYY" from the build date (not a made-up
  issue number: a number would make visitors ask what it counts) and
  "gegen Spende".
- **Hero:** the existing hero selection (configured `hero_image`, else first
  landscape recent photo), shown large and untouched, with a 2px ink border
  (`img.hero__image` stays). Over its lower left corner: cut-out headline
  blocks with the photo's title and, on a second block, location and year.
  Round red "NEU!" sticker at the top right corner. Without a hero, the cover
  is masthead + contents only.
- **Contents teaser:** the first three listed galleries as numbered entries
  (`01`, `02`, `03` in red Anton, title, photo count), each linking to its
  gallery. Needs the core change below.
- **Intro:** `homepage_content` from `index.md`, typewritten, in
  `section.homepage-intro`.
- **Recent shots:** cut-out section heading, layout toggle, "All galleries"
  link, and the pasted-in thumbnail grid as in galleries.
- Recent posts are not shown (editorial doesn't either).

**Gallery index** — "Inhalt", a typed table of contents: one row per gallery
with number, title, leader dots and photo count
(`01 ........ Hafenkante ........ 24 photos`), plus a small taped-in cover
photo (first photo of the gallery, as editorial does). Optional intro text
from the gallery index content stays.

**Gallery** — cut-out title block, optional description, layout toggle, and
**pasted-in thumbnails**: each thumbnail sits on light paper with a 2px ink
border and hard shadow, is rotated by a small fixed angle (cycling e.g.
−1.6°, +1.1°, −0.6° by position), held by two strips of packing tape, and
straightens on hover/focus. Below the image, **label-maker tape**: the title
on a black (sometimes red) embossed strip, the location and year on a
smaller brown strip. Works in both `grid` and `masonry` layouts. The
PhotoSwipe `data-pswp-*` attributes stay as in editorial.

**Photo page** — the photo large, straight and untouched. Caption
typewritten below. Beside or below it (responsive), the **index card**
headed "Karteikarte · Foto": lined card paper with a red header rule, a
strip of tape at the top, the metadata as typed label/value rows, and a red
rubber stamp with the photo's date (stamp text e.g. `20 DEZ 2019`). Which
rows appear follows `site.photo_display_fields`, exactly as in editorial.
Tags are the card's last row (label `Tags`, inside the same `.photo-meta`
list, as recovery requires): **die-cut stickers** stuck onto the card's paper
and slightly overlapping its bottom edge (pill or rectangle, white outline,
small fixed rotations, some red, some brown), still `a.tag` links. The
maintainer chose this over placing them below the card, which would have
required a recovery parser change. Previous/next
links look hand-drawn (arrows).

**Lightbox** — stays dark and calm for viewing. Only the caption uses the
label-maker look. Fields follow `site.lightbox_display_fields`.

**Blog index and post** — typewritten body text, cut-out headlines, tags as
stickers. Photo cards from shortcodes (`div.photo-card`) get tape and the
paste-up border via CSS.

**Simple pages** — typewritten, cut-out headline.

**Tag and location index** — a sticker wall replacing editorial's grid of
cover-photo cards: every tag or location as a die-cut sticker with its photo
count, sized in a few steps by that count. No cover photos. **Tag and location
pages** — cut-out title, pasted-in thumbnail grid.

**404** — "ABSEITS!" as a large cut-out headline, a short line, and a link
home.

**Feed and sitemap** — same output as editorial.

### Responsive

Mobile-first CSS, like editorial (which uses `min-width` breakpoints at
40em, 48em, 64em and 90em). The same rules apply to every page:

- `<meta name="viewport" content="width=device-width, initial-scale=1">` in
  `base.html`.
- **No horizontal scrolling** at any width down to 320px. Rotated,
  taped and shadowed elements are kept inside the viewport (tape strips and
  shadows must not stick out past the screen edge).
- **Navigation:** on small screens the menu collapses behind a toggle button,
  as in editorial (`.nav-toggle`), restyled in zine look. The ⚽ toggle stays
  reachable. Tap targets at least 44×44px.
- **Ransom-note title:** scales down and may wrap; never overflows.
- **Masthead and headlines:** sizes scale with the viewport
  (`clamp()`); the cover masthead goes from ~112px on desktop to a size that
  fits "OBSCURA!"-length titles on a 320px screen.
- **Cover:** on small screens the cut-out headline blocks move *below* the
  hero photo instead of covering it, and the "NEU!" sticker shrinks and stays
  inside the viewport. The contents teaser stacks to one column.
- **Thumbnails:** grid goes from 1 column (phone) to 2 and 3. Tilts are
  smaller on phones (at most ~0.8°), so the photos stay large. Because there
  is no hover on touch screens, nothing important depends on hover; the
  straighten-on-hover effect is a desktop extra (`@media (hover: hover)`).
- **Photo page:** photo full width; the index card goes below the photo
  instead of beside it, straight (no rotation) on phones.
- **Index card, label tape, stickers:** long titles, places and EXIF values
  wrap instead of overflowing; label tape may break onto two strips.
- **Gallery index "Inhalt":** on phones the leader dots shrink or disappear
  and the cover thumbnail moves above the row, so title and count stay
  readable.
- **Sticker walls:** wrap naturally; the largest size step is capped on
  phones.
- **Lightbox:** PhotoSwipe's own touch handling (swipe, pinch) stays; the
  caption tape wraps.
- **Texture:** the photocopy overlay is `position: fixed` with
  `pointer-events: none` and must not cause repaint jank on scroll on phones
  (check on a real device or in a mobile emulator).

**Verification:** each page checked at 320, 375, 768, 1024 and 1440px wide in
both light and Flutlicht mode, in the browser's device emulation, before the
theme is called done. The theme-contract tests check the viewport meta tag
for every theme; layout itself isn't unit-testable without a browser, so it
is part of the manual check list in the implementation plan.

### Core change: galleries on the homepage

`renderHomepage` (`src/rendering.ts`) additionally passes the listed
galleries, in the order of `galleries.yaml`, as `galleries`. Additive:
editorial ignores it. Documented in `docs/theming.md` under the homepage's
template variables.

### Tests

New: a theme-contract suite that runs once per built-in theme (discovered
from `themes/*/manifest.yaml`, so new themes are picked up automatically),
building the existing fixture site with `theme: <name>`:

- every required template exists, and the build succeeds;
- every route produces a page (homepage, gallery index, galleries, photos,
  blog, posts, pages, tags, locations, 404, `feed.xml`, `sitemap.xml`);
- the generator tag is present with `data-theme` set to the theme name;
- every page has the responsive viewport meta tag;
- every recovery selector from the contract table returns what the parsers
  expect;
- the recovery round trip (`test/recover/roundtrip.test.ts`, today
  editorial-only) passes for the theme.

Kiezkicker-specific tests where behaviour is logic, not looks: the issue line
is derived from the build date; the contents teaser lists the first three
listed galleries with counts; the ransom title's text equals `site.title`;
photo-page rows follow `photo_display_fields`.

Existing editorial-only tests stay as they are unless they are better
expressed in the new suite.

### Documentation

- `docs/theming.md`: a rule that every theme, built-in or custom, must be
  responsive, with the checklist from [Responsive](#responsive); Kiezkicker as a second built-in theme with a short
  description and screenshot; correct the template list (tag and location
  templates are missing today); the new `galleries` homepage variable; the
  recovery contract (which classes a theme must keep), so authors of custom
  themes know it too.
- `README.md`: feature list and project tree mention both themes.
- `docs/content-model.md`: `theme` accepts `editorial` or `kiezkicker`.
- `CHANGELOG.md`: entry under Unreleased.
- Fix the misleading "fallback base templates" comment in
  `src/rendering.ts`.

## Left to the builder

- Exact spacing, sizes and breakpoint values, within the rules in
  [Responsive](#responsive), guided by the approved mockup (the maintainer's "that's EXACTLY the direction").
- Exact dark-mode colour values, within WCAG AA.
- Sticker size steps on the tag and location indexes.
- How the ransom-note letters are produced (spans vs. CSS), as long as the
  title text stays intact.
- Font subsetting tool and file layout under `assets/fonts/`.
- Ordering of the work into commits on `feat/kiezkicker-theme`.
