# Newspaper Theme — Design Spec

- **Date:** 2026-12-21
- **Status:** Implemented (#39)
- **Ticket:** `obscura-uor3`
- **Mockups:** private artifact page "Newspaper theme: first ideas"
  (maintainer only, linked in the ticket), rounds 1–4. Where the mockups and
  this spec disagree, the spec wins. The mockups load their fonts from Google
  Fonts and use made-up places and dates; the theme does neither.

## Summary

Add Obscura's third built-in theme, `themes/newspaper/`: a classical
broadsheet set in type. Warm newsprint, press ink, heavy serif headlines,
thick-and-thin double rules, a press-red accent and small monospace labels
against serif text. Its dark mode is the paper's **Late Edition**.

The starting point is the `broadsheet` theme of the maintainer's playground
site (<https://jemayer.github.io/playground-qwen4-splash/>), carried over to a
whole portfolio and tested against the maintainer's real photos.

## Why

- Editorial is quiet and modern, Kiezkicker a loud zine. A classical
  newspaper is a third, clearly different voice.
- It is the first built-in theme made for **text**: the journal, posts and
  the about page get real typography (drop caps, justified and hyphenated
  text, epigraphs, pull quotes). Hyphenation needs the right page language,
  which is why the language setting (`obscura-c38m`) landed first.
- The galleries get a layout no other theme has: **picture spreads**, the way
  a newspaper prints a picture page. The maintainer: "This is something
  original."

## Goals

- `theme: newspaper` in `site.yaml` is all a user needs; no other settings.
- Every page type has a Newspaper look (see [Page by page](#page-by-page)).
- Every page looks **finished without photo titles or descriptions.** Most of
  the maintainer's photos have neither; captions fall back to place and date.
- Light edition and Late Edition, switched with a toggle or following the
  system setting, like the other themes.
- Responsive from 320px, mobile-first, nothing that depends on hover.
- Passes the shared theme contract and the recovery round trip unchanged,
  plus its own tests in `themes/newspaper/tests/`.

## Non-goals

- **No photo filtering.** No greyscale, no tint, no grain. Colour photos were
  tested on the paper and in the Late Edition and work well.
- No core changes beyond one variable (see
  [Core addition](#core-addition-the-listed-galleries-on-gallery-pages)).
- No invented content: no section headings, pull quotes or "In brief" boxes
  that the content doesn't contain. Pull quotes are the author's own
  blockquotes.
- No pagination. Long galleries render whole, as in the other themes; see
  `obscura-gie2`, which now notes that pagination must keep spreads whole.
- No translated labels: English, like the other themes. Dates come from the
  existing filters (English month names).
- No Weather or Price boxes beside the masthead.
- No visitor theme switcher (discussed and dropped).

## Approaches

How the gallery spreads get built (the only part with real alternatives):

1. **In the templates (chosen).** Nunjucks' `batch(6)` cuts a gallery into
   blocks of six; the template looks at the orientation of each block's first
   photos and picks the split; CSS sizes every photo from its aspect ratio.
   Static HTML, no script, no core change, works without JavaScript.
2. **A layout script**, like Kiezkicker's masonry. Rejected: the page would
   jump while loading, it needs JavaScript, and it gains nothing because the
   grouping is fixed.
3. **A grouping helper in the core.** Rejected: breaks "theme only" for
   something a template can do.

For long galleries the maintainer compared two variants as mocks: **A**, one
spread followed by an even contact sheet, and **B**, spreads all the way
down. **B was chosen.**

## Look

### Palette

| Token | Light edition | Late Edition |
|---|---|---|
| paper | `#f4f1e8` | `#17140f` |
| paper, lighter (boxes) | `#fbf9f2` | `#201c16` |
| ink | `#1c1710` | `#ece4d4` |
| dim ink (secondary text) | `#6f6558` | `#a69b89` |
| hairline | `#d9d2c0` | `#3a332a` |
| press red (labels, numbers, accents) | `#a51e22` | `#e2574d` |
| standfirst | `#3b342a` | `#cfc5b2` |

All as custom properties (`--np-*`) at the top of the stylesheet, like
Kiezkicker's `--kk-*`, so users can override them. Text colours must reach
WCAG AA on their paper (check the red on paper for small labels in both
editions; darken or brighten slightly if needed).

Red in colourful photos (red signs, clothing) next to the press red: watch it
with the maintainer's real galleries while building; if it clashes, the red
retreats to fewer, smaller places (numbers and kickers only).

### Type

- **Fraunces** (variable: weight 300–900, optical size 9–144, roman and
  italic) for headlines and text. Headlines heavy (800–900) at large optical
  size; body text at weight ~350–400, small optical size.
- **JetBrains Mono** (400, 600) for labels, kickers, date lines, numbers and
  photo data, in small caps-like uppercase with wide letter spacing.
- Both OFL, shipped in `assets/fonts/` with their licences, subset to Latin
  and Latin-1 (umlauts, ß, typographic quotes and dashes). No third-party
  requests.

### Elements

- **Double rules** (`3px double` ink) under the masthead, around date lines
  and above section heads; **hairlines** between columns.
- **Kickers:** small red mono uppercase labels above headlines ("The picture
  page", "The Journal").
- **Drop caps** on the first paragraph of lead texts.
- **Standfirst:** italic, with a short red rule on the left.
- **Numbers on photos:** a small boxed mono number in the top-left corner,
  matching the captions block.
- Near-square corners everywhere; no shadows.
- **Long text** in posts and pages: one justified, hyphenated column
  (`hyphens: auto`, relying on `<html lang>`), never newspaper columns for
  long text, except on the about-style simple page (see below).

## Page by page

Recovery hooks the shared contract checks are listed with each page; the
theme must keep them (see [Recovery](#recovery)).

### Every page

- **Header:** a slim bar with the site title (`header .site-title a`, the
  title text first) and the navigation (`nav.site-nav > a`) in mono
  uppercase, the edition toggle at the end. A double rule beneath.
- **Section line** under the header on inner pages: breadcrumb left, page
  facts right (e.g. "109 photos · 2023–2026"), mono, between rules.
- **Footer:** double rule, credit and licence line, social links, the
  generator line, in mono.
- Phones: the navigation becomes a simple menu button; the bar stays one line.

### Front page (`homepage.html`)

- **Masthead:** the site title, centred and very large (scaled to the width on
  phones), then a date line between double rules: the issue
  (`build_month`, "No. 12/2026"), the build date, and "Photography Edition"
  (Late Edition: "Late Edition").
- **Lead picture:** the hero photo (`hero.photo`, as `img.hero__image`),
  linked to its photo page. Headline: the photo's title; without one, its
  place; with neither, no headline. The site subtitle as italic standfirst.
  A caption line with place, date, credit and camera, each left out when
  missing.
- **Beside it** (one column below it on phones): "In this edition", the listed
  galleries with photo counts; and the newest journal post (title, summary
  with drop cap, "Continue reading").
- **Latest pictures:** the recent photos (`recent_photos`, already capped at
  `recent_shots_count`) in aligned columns, upright boxes,
  photos of the other orientation cropped a little above centre
  (`object-position: 50% 30%`), each with its caption line underneath
  (see [Captions](#captions)); no numbers here.
- **Homepage content** (`site/content/pages/index.md`), if any, as an
  editor's note in `section.homepage-intro`.

### Gallery index (`gallery-index.html`)

"Galleries" as section masthead; each listed gallery as a short article: a
3:2 cover (first photo, cropped above centre), the gallery title as
headline, its description as standfirst, "N photos". Two or three aligned
columns on wide screens (subgrid rows), one on phones. Gallery index content
(`index.md`) as an intro paragraph above.

### Gallery (`gallery.html`): picture spreads

- Section line: "Galleries › <title>" on the left, "<n> photos · <first
  year>–<last year>" on the right (the years from the photo dates, left out
  when no photo has a date; one year alone when they agree). *(Builder's
  call.)*
- Then kicker "The picture page", the gallery title as `h1`,
  the description as standfirst (`.page-subtitle`), and the gallery's
  `index.md` text, if any, in `.gallery-content` below.
- **Spreads:** the photos in blocks of six (`batch(6)`), in gallery order.
  Each block is two rows, a large row and a smaller one:
  - A photo is upright when its height is greater than its width (square
    counts as wide).
  - If at least two of the block's first three photos are upright, the large
    row takes three photos and the small row the other three (3 + 3);
    otherwise 2 + 4.
  - In each row all photos share one height and stay **whole** (no
    cropping): each photo's flex share and aspect ratio come from its width
    and height (from `photo.variants`).
  - The last block may be short: 1–3 photos form one row; 4–5 split 2 + rest.
    A row with a single photo is capped in height (about 80% of the screen)
    and centred.
- **Numbers** run through the whole gallery (1 … n), not per spread.
- **Captions block** after each spread, in three columns on wide screens:
  number, then the photo's caption line (see [Captions](#captions)). The
  credit appears once at the end of the gallery: "Photos:" and the distinct
  photographers of its photos, left out when none is known. *(Builder's
  call.)*
- From the second spread on, each spread has a small heading:
  "Pictures 7–12", with "<gallery title>, continued" on the right.
- Every photo links to its photo page and opens the **lightbox** (the
  `a.gallery-item` markup with `data-pswp-*` attributes inside a
  `.gallery-grid` container carrying `data-lightbox-fields`, as in
  Kiezkicker's `partials/thumb.html`, so the existing lightbox script works).
- The gallery `layout` setting (masonry/grid) is ignored; spreads replace
  both. The layout toggle is not shown.
- **Phones:** the large row stacks, each photo full width and whole; the small
  row becomes two-by-two squares (cropped above centre). Captions in one
  column after each spread.

### Captions

One rule for every place a photo's caption appears (spreads, latest pictures,
photo page headline):

- The photo's title, if it has one, followed by place and date.
- Otherwise place and date: "Montreal, 24 August 2024."
- Only one of them: that one. Neither: "Untitled."

### Photo page (`photo.html`)

- The whole photo (`.photo-detail__image img`), as large as the screen
  allows, never cropped.
- **Headline:** the title in `h1.photo-detail__title` if the photo has one.
  Without a title, the headline shows place and date but **without** the
  `photo-detail__title` class, so recovery doesn't read the place as a title.
- The description, if any, as one italic line (`.photo-detail__caption`).
- Credit line (photographer), tags as small boxed labels.
- **"Picture desk"** table with an inverted (ink) header: the metadata rows
  with the exact labels recovery reads (`.photo-meta__label` /
  `.photo-meta__value`: Photographer, Date with `time[datetime]`, Camera,
  Lens, Settings, Location with a link, License, Tags with `a.tag`), filtered
  by `photo_display_fields` as in the other themes.
- Links back to the gallery and to posts that use the photo (`back_links`).

### Journal (`blog-index.html`)

- "The Journal" as section masthead.
- **Lead story:** the newest post, with its first photo (`post_photos`), its
  `summary` as opening paragraph with a drop cap, the date and a reading time
  ("4 min read": the word count of `renderedContent` with tags stripped,
  divided by 200, rounded up).
- **Older posts** in aligned columns: kicker (date), headline, 3:2 photo
  (cropped above centre), summary, reading time. Columns have equal widths
  (gaps, not padding) and share their rows (subgrid), so everything lines up
  when a headline wraps. Posts without a photo keep the row empty, not
  collapsed.
- Phones: one column, short articles with square thumbnails.

### Post (`blog-post.html`)

- Red section label "The Journal", the title centred as `article h1`, a date
  line between rules (`time[datetime]`).
- A blockquote at the very start of the post is styled as an **epigraph**.
- One justified, hyphenated text column (`.post-body`) with a drop cap; a
  narrow side column with tags (`.post-list__tags .tag`), reading time and
  date (below the title on phones).
- Photos (`div.photo-card`) break out wider than the text column and show
  whole, with their caption.
- Other blockquotes as pull quotes between hairlines, in italic.

### Simple page (`page.html`), e.g. About

- The page title as headline (`main h1`), body in `.page-body`.
- The first paragraph as a large italic lead; the first photo beside it as a
  portrait (when the page has one).
- The rest in three columns with rules from about 900px (one column below);
  blockquotes as pull quotes; headings span all columns.

### Tags and places

- **Indexes** (`tag-index.html`, `location-index.html`): a newspaper index:
  alphabetical entries in columns with leader dots and photo counts, a
  letter heading per initial.
- **Tag and place pages** (`tag.html`, `location.html`): kicker "Tag" or
  "Place", the name as headline, then the photos as picture spreads exactly
  like a gallery.

### 404

A correction notice: kicker "Correction", headline "This page does not
exist", a short line in the paper's voice ("An earlier edition linked to a
page that has since been withdrawn.") and a link to the front page.

### Late Edition

The same layout on dark newsprint (palette above). The date line reads "Late
Edition". The toggle and the stored choice work like the other themes
(`data-theme` on `<html>`, `localStorage`, system setting as default).

## Responsive

Not two states (wide and phone) but a layout that holds at every width.
Decided 2026-12-21 after a test of the spread mock found the gallery heading
overflowing at 768px, between the "desktop" and "phone" layouts.

### Width ranges

In `em`, so browser zoom and larger default font sizes move them too:

| Range | Width | Typically |
|---|---|---|
| S | below 30em | phones |
| M | 30–48em | large phones, phones held sideways, small tablets |
| L | 48–64em | tablets, narrow windows |
| XL | from 64em | desktops |

The page is capped at about 78em and centred.

### Let content decide where it can

- Text and caption columns get a minimum width, not a count (`columns:
  <min width>`), so the browser chooses one, two or three columns.
- Teaser grids (journal, gallery index, latest pictures) fill as many
  columns as fit (`repeat(auto-fill, minmax(…))`), with subgrid rows.
- Components that appear at different widths react to **their own** width
  (container queries), not the window's: a spread in the main column, "In
  this edition" in the front page's side column.
- Headline sizes scale with `clamp()`; long words may break (`overflow-wrap`,
  `hyphens: auto`).

### Element by element

| Element | S | M | L | XL |
|---|---|---|---|---|
| Masthead (front page) | scaled to the width, may take two lines | as S | one line if it fits | full size |
| Navigation | menu button | menu button | links if they fit in one line, else menu button | links |
| Front page | one column | one column | lead photo full width, "In this edition" and journal side by side below | lead with side column |
| Gallery heading | title, standfirst below | as S | as S | title and standfirst side by side |
| Spreads | see below | | | |
| Journal, gallery index | one column, square thumbnails | two columns | two or three | three |
| Post | one column, side facts under the title | as S | text column with side column | as L, photos breaking out wider |
| About-style page | one column | one column | two columns if each keeps its minimum width | up to three |
| Photo page | photo, caption, picture desk stacked | as S | as S | picture desk beside the caption |

### Spreads at every width

Requirements, not a technique (a test on the mock showed that rows wrapping
by width with equal heights per line work, and that the details need tuning
on screenshots):

- All photos in a line share one height and stay whole. Only on S do the
  small rows become two-by-two squares cropped above centre.
- A row wraps when its photos would otherwise get too low; no line lower
  than about 7rem on S and 9rem above.
- No photo left alone on a line grows beyond the size of its row's other
  photos.
- No photo is taller than about 85% of the screen height (phones held
  sideways).

### Awkward content

The theme's tests and screenshots use, besides the shared fixture: a long
site title, long German compound words in justified columns, long gallery
titles, galleries of 1, 5 and 7 photos, galleries that are all upright or all
wide, a site without hero photo and without posts.

### Checking it

By screenshots while building, of every page type at 320, 375, 414, 600,
768, 900, 1024, 1180, 1280, 1440 and 1920px and on a phone held sideways
(844×390), in both editions, with the awkward content above. Nothing may
stick out sideways at any of them. (An automated check was tried and parked:
`obscura-1o3j`.)

## Recovery

The theme keeps every hook the shared contract checks, and the round trip
must pass unchanged:

- every page: `header .site-title a`, `nav.site-nav > a`;
- homepage: `img.hero__image`, `section.homepage-intro` for page content;
- gallery: first `h1` is the gallery title, `.page-subtitle`,
  `.gallery-content`;
- photo: `.photo-detail__title` (only for real titles),
  `.photo-detail__caption`, `.photo-detail__image img`, the meta labels above;
- post: `article h1`, `article time[datetime]`, `.post-body` with
  `div.photo-card`, `.post-list__tags .tag`;
- page: `main h1`, `.page-body`.

## Files

```
themes/newspaper/
  manifest.yaml        name, description, version, author
  README.md            look, tweaking (tokens), fonts, screenshot
  templates/           all required templates, partials as needed
  assets/css/          style.css, fonts.css, lightbox.css
  assets/js/           lightbox.js (from the other themes)
  assets/fonts/        Fraunces, JetBrains Mono (woff2), OFL licences
  assets/images/       favicon.svg
  tests/newspaper.test.ts
```

Docs: theming guide (built-in themes), content model (`theme` row), a
screenshot in `docs/assets/`, changelog.

## Tests (`themes/newspaper/tests/`)

Built with the shared helpers (`buildFixtureWithTheme('newspaper', …)`).
Spread tests need galleries with chosen orientations; generate small test
images of given sizes in the test (sharp) rather than adding binaries.

- Spreads: blocks of six; 2 + 4 vs 3 + 3 by the upright rule; short last
  blocks (1, 3, 5 photos); numbers run 1 … n across spreads; each photo's
  flex share matches its aspect ratio.
- Captions: title; place and date; one of them; neither ("Untitled.").
- Photo page: untitled photo → headline without `.photo-detail__title`;
  titled → with it.
- Journal: reading time; lead story uses the first photo.
- Late Edition label and toggle present; fonts are local (`@font-face` URLs
  relative, files exist).
- Gallery `layout` setting doesn't change the markup.

Layout across widths is checked by screenshots while building (see
[Responsive](#responsive)).

## Core addition: the listed galleries on gallery pages

Decided 2026-12-21 (option 2 of two; the other was dropping the link). The
mocks end each gallery with "Continued on page 3: Film Photography" and
number the galleries like pages, but a gallery page only gets its own
gallery. So `renderGalleryPage` also passes `galleries`: the listed
galleries in their order, the same list the gallery index gets. This is the
theme's only core change; other themes ignore the variable.

- Newspaper numbers a gallery by its position in that list ("Page 2" in the
  section line) and links the previous and next gallery in the footer
  ("← Page 1: Monochrome Streets", "Continued on page 3: Film Photography →").
  The first gallery has no "previous", the last no "next".
- An unlisted gallery isn't in the list: no page number, no neighbours, just
  a link to all galleries.
- Tests in `test/`: `gallery.html` gets `galleries`, listed only, in order.
  Theming guide: document the variable.

## Left to the builder

Exact sizes, spacing and breakpoints; the drop-cap and epigraph details;
how the menu opens on phones; partial structure; the favicon; how the hero
caption reads when data is missing. Follow the mocks where they show it.
