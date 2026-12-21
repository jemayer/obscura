---
# obscura-uor3
title: 'Newspaper: a third built-in theme in broadsheet style'
status: completed
type: feature
priority: normal
created_at: 2026-12-21T16:43:59Z
updated_at: 2026-12-21T19:51:56Z
blocked_by:
    - obscura-c38m
---

## Idea

A third built-in theme, `theme: newspaper`: a classical broadsheet, set in type. Warm newsprint, press ink, heavy serif headlines, thick and thin double rules, a press-red accent and small mono labels against serif text. It differs clearly from Editorial (quiet, modern) and Kiezkicker (loud zine), and it shows off the text-heavy pages: the journal, posts and the about page.

Starting point: the "broadsheet" theme of the playground site (https://jemayer.github.io/playground-qwen4-splash/, theme `broadsheet`):

- Paper `#f4f1e8`, lighter paper `#fbf9f2`, ink `#1c1710`, dim ink `#6f6558`, hairline `#d9d2c0`, press red `#a51e22`, ink blue `#23425f`.
- Fraunces (serif, up to weight 900, optical sizes) for headlines and text; a monospace for labels, date lines and photo data.
- Thick-thin double rules (`3px double`) under section heads and around date lines; hairlines between columns; drop caps; pull quotes in italic between hairlines; near-square corners.

Mocks (maintainer-only, private): https://claude.ai/artifact/1VGbpzsLqYX2vpPy5mCpMn

## Decided (2026-12-21)

- **Photos are never filtered:** no greyscale (unlike the playground). Colour photos were tested in the mocks and work well on the paper and in the late edition.
- **Dark mode is the "Late Edition":** light ink on dark newsprint (`#17140f` paper, `#ece4d4` ink in the mocks), double rules in light ink, the red slightly brighter (`#e2574d`) for small labels. The date line reads "Late Edition" instead of "Photography Edition". Follows the system setting, with a toggle like the other themes.
- **Most photos have no title and no description:** every page must look finished without them. Captions fall back to place and date; a description, if there is one, is a single italic line, never article text.
- **No "Weather" or "Price" boxes** beside the masthead.
- **Preview boxes have fixed shapes and are filled:** journal teasers 3:2, "Latest pictures" upright. A photo of the other orientation is cropped a little above the centre (`object-position: 50% 30%` or similar), so heads and the tops of buildings stay. The post and photo pages always show the whole photo.
- **Columns line up:** equal column widths (gaps, not padding), and teaser columns share their rows (CSS subgrid), so labels, headlines, photos, text and dates align even when a headline wraps.

- **Long galleries (2026-12-21):** variant B, picture spreads all the way down (blocks of six, 2 + 4 or 3 + 3 by orientation, every photo whole). Mocks round 4.
- **Name and labels:** `newspaper`, English labels.
- **Spec:** `docs/superpowers/specs/2026-12-21-newspaper-theme-design.md`.

## Pages (from the mocks)

- **Front page (homepage):** centred "Obscura" masthead (site title), a date line between double rules with issue number and build date (`build_month`, like Kiezkicker's issue) and "Photography Edition" / "Late Edition". The hero photo as lead picture with headline (title), the site subtitle as italic standfirst, and a caption line with credit and camera data. Beside it "In this edition" (the listed galleries, `galleries`) and the newest journal post with a drop cap. Below, "Latest pictures" in columns.
- **Gallery as a picture page:** a breadcrumb section line, headline, standfirst (gallery description), a spread of one large and several smaller photos with numbers, and one captions block ("1 Montreal, 24 August 2024."), the credit once. "Continued on page …" links to the next gallery. The spread needs a few fixed patterns chosen from each photo's width and height (available to templates via `photo.variants`), plain columns as fallback for long galleries and on phones. Kiezkicker's masonry script shows a theme can place photos itself.
- **Photo page:** the whole photo, then a caption line: title as headline if present, otherwise place and date as headline; the credit; tags; the photo data in a "Picture desk" table with an inverted header.
- **Journal (blog index):** "The Journal" as section masthead, the newest post as lead story (first photo via `post_photos`, `summary` as opening paragraph with drop cap, reading time from the word count of `renderedContent`, Nunjucks `wordcount`), older posts in aligned columns.
- **Post:** centred headline under a red section label, date line between rules, a blockquote at the very start styled as an epigraph, one justified and hyphenated text column with a drop cap (no newspaper columns for long text), a narrow side column with tags, reading time and date, photos breaking out wider than the text.
- **Simple pages (about):** page title as headline, first paragraph as large italic lead, first photo beside it as a portrait, the rest in three columns with rules (one column below about 900px), blockquotes as pull quotes.
- **Tags, places, 404:** still to be designed in the same language.
- **Phones:** masthead scaled to the width, one date line, lead photo edge to edge, galleries and posts as short articles with square thumbnails, one column everywhere. Responsive from 320px.

## Constraints

- **Theme only:** everything above works with the data templates already get; no core change is planned. Things the mocks deliberately left out because a theme can't produce them: invented section headings, automatic pull quotes, an "In brief" box from page front matter.
- **Fonts ship with the theme** (Fraunces and the mono font, both OFL), no third-party requests, licences in `assets/fonts/`.
- **Self-contained theme folder** (ADR-020): `themes/newspaper/` with `README.md` and its own tests in `tests/`; it must pass the shared theme contract and the recovery round trip.
- **Hyphenated justified text needs the right page language:** see obscura-c38m (language setting), which should land first.

## Open questions

- Name: `newspaper`, `broadsheet` or something else?
- Labels in English ("The Journal", "In this edition", "Picture desk", "Late Edition") like the other themes?
- The spread patterns for galleries: which ones, and from how many photos on?
- How red in colourful photos (red signs, clothing) sits next to the press red: watch it while building.

## Todo

- [x] Decide the open questions (next-gallery link: small core addition, gallery pages get the listed galleries)
- [ ] Spec and plan
- [ ] Build the pages listed above, light and late edition, 320px and up
- [ ] Theme tests in `themes/newspaper/tests/`, README, theming guide section, screenshot in `docs/assets/`
- [x] Changelog

## Summary of Changes

- New built-in theme `themes/newspaper/` (`theme: newspaper`): a broadsheet with masthead and lead story on the front page, picture spreads for galleries, tags and places (blocks of six: a large and a small row, numbered through the gallery, captions block per spread), a picture-desk table on photo pages, the Journal with lead story and aligned teasers, posts with drop cap, epigraph, pull quotes and reading time, the About page in columns, indexes with letter headings and leader dots, and a 404 correction notice. Light edition and Late Edition (dark), saved per visitor, following the system setting by default.
- Tag and place names (lower case from the core) are shown with a capital at the start of every word (CSS only, the HTML keeps the core's text).
- The footer prints the site licence after the copyright, Creative Commons licences linked to their text.
- Captions follow one rule everywhere: title, then place and date; without a title place and date; with nothing "Untitled.".
- Fraunces and JetBrains Mono ship with the theme (OFL, Latin subset, no third-party requests).
- Core: `gallery.html` also gets `galleries` (the listed galleries in order), for the page numbers and the previous and next gallery.
- Tests: `themes/newspaper/tests/newspaper.test.ts` (spread rule, numbering, captions, headlines, reading time, neighbours, a site without photos or posts, indexes, editions, WCAG AA contrast of every text colour on both papers); `test/rendering-gallery.test.ts` for the new variable. The shared contract and the recovery round trip run against the theme.
- Docs: theme README, a Newspaper section with screenshot (`docs/assets/newspaper-01.jpg`) in the theming guide, content model, project README, changelog.
- Checked: every page of three sites (with the extra galleries and posts, with very long German titles and all-upright/all-wide galleries, and one without photos or posts) at 12 widths from 320px to 1920px plus a phone held sideways, both editions: nothing sticks out.
- Proof screenshots (private): https://claude.ai/artifact/3ezdaw1apwGkMg9JTF63dJ
