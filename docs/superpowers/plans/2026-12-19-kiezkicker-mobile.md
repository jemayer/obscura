# Kiezkicker on Phones Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Below 48em, make Kiezkicker calm and photo-first. Photo grids become two-column contact sheets; the front page, photo page and blog get a quieter zine look. Tablets, desktops and Editorial stay exactly as they are.

**Architecture:** One new section at the very end of `themes/kiezkicker/assets/css/style.css`, a single `@media (max-width: 47.999em)` block titled "Phones: quiet zine, contact sheets". It wins over the desktop rules by coming later with selectors of the same specificity, not by `!important`. There are no template, JavaScript or core changes: `gallery-layout.js` already reads the column count from the computed `grid-template-columns`.

**Tech Stack:**
- CSS;
- Vitest with static regex scans of the built `style.css`, comments stripped, as in `test/kiezkicker.test.ts`;
- Playwright (`playwright-core`, the headless shell under `~/Library/Caches/ms-playwright`) and ImageMagick for the visual checks, as scratch scripts outside the repo.

**Spec:** `docs/superpowers/specs/2026-12-19-kiezkicker-mobile-design.md`

## Global Constraints

- **"Phone" means below 48em:** every new rule lives inside `@media (max-width: 47.999em)`. Nothing changes at 48em and wider.
- **Responsive from 320px,** in light and Flutlicht, with no horizontal scrolling.
- **Photos are never filtered, recoloured or transformed.** No `transform`, `filter` or `mix-blend-mode` on any rule whose selector ends in a photo `img`; the existing test "never transforms or filters photos" must stay green.
- **Masonry never crops,** and every grid keeps its reading order (left to right, then down).
- **The photo page keeps every metadata field with its field name.**
- **No `!important`** in the new section.
- **Editorial:** `git diff main -- themes/editorial` stays empty.
- **No core, JavaScript or template changes,** and Prettier never runs on Nunjucks templates.
- **New token:** `--kk-contact: #16110d`, the dark contact-sheet strip, the same in light and Flutlicht, defined once in the light `:root`.
- **Contact-sheet label text:** `Kontaktbogen`.
- **The maintainer's git rule:** do not commit or push unless the maintainer says so. Leave the work uncommitted with checks green, and keep the ticket file current.
- **Checks command:** `npm run typecheck && npm run lint && npm run format:check && npm test`.

## Review Focus

1. **Masonry with 2 columns on a phone:** the script re-measures cards with the new 4px `margin-bottom`. Expect no overlaps, no crop, and reading order left to right. Pinned in Task 1, step 6.
2. **Tapping a contact-sheet thumbnail** still opens the lightbox with the title and place, now that the caption labels are hidden. Pinned in Task 1, step 6.
3. **Keyboard focus on a frameless thumbnail** must stay visible: the desktop focus style rotates the paper card, which no longer exists. Pinned in Task 1, step 1 (a `:focus-visible` outline rule in the phone block).
4. **Grids with 1 or 3 photos** (tag and location pages): the sheet must not look broken with an empty half column. Pinned in Task 1, step 6 (a screenshot of a one-photo tag page).
5. **The 48em boundary:** at 767px there's a contact sheet and burger; at 768px the desktop framed grid, with no half-applied mix. Pinned in Task 5, step 2 (screenshots at 767 and 768px).

---

### Task 0: Baseline and ticket

**Files:**
- Create: `.beans/<id>--kiezkicker-phones-quiet-zine-contact-sheets.md` (via `beans create`)
- Scratch, not in the repo: `$S/pw/baseline.cjs` and `$S/baseline/`, where `$S` is the session scratchpad

**Interfaces:**
- Produces: `$S/baseline/<page>-<width>.png`, for the pixel comparison in Task 5.

- [ ] **Step 1: Create the ticket**

Run: `beans create "Kiezkicker: calm phone layout (contact sheets, quiet zine)" -t feature -s in-progress -d "<spec summary + link to the spec, checklist of Tasks 1-5>"`
Expected: a new id.

- [ ] **Step 2: Build the demo site from the unchanged theme and capture the baseline**

`baseline.cjs` takes full-page screenshots of these pages: `/`, `/photography/`, `/photography/sample/`, `/photography/sample/sample-01/`, `/blog/`, `/blog/polychrome/`, `/about/`, `/tags/`, `/tags/abstract/`, `/locations/`, `/locations/fehmarn-germany/`, `/404.html`. It shoots each at 768 and 1280px, in light and dark.

- Before each shot, inject `.site-footer__inner span { visibility: hidden }`, because the build time changes with every build.
- Wait for `document.fonts.ready` and 400ms before shooting.

Run: `npx tsc && node $S/build-demo.mjs $S/demo`, serve `$S/demo/dist` on 127.0.0.1:8765, then `node $S/pw/baseline.cjs $S/baseline`.
Expected: 48 PNGs (12 pages, 2 widths, 2 schemes).

---

### Task 1: The phone section and contact sheets

**Files:**
- Modify: `themes/kiezkicker/assets/css/style.css`:
  - add `--kk-contact` to the light `:root` (around line 59);
  - append the new section at the end of the file.
- Test: `test/kiezkicker.test.ts`:
  - two helpers at top level, next to `buildKk`;
  - a new `describe('phones: quiet zine, contact sheets')` before the Editorial describe.

**Interfaces:**
- Produces:
  - `phoneCss(css: string): string`, every `@media (max-width: 47.999em) {` block of the comment-stripped CSS, joined (the same slicing as the existing inline code in "gives the title the room on phones");
  - `outsidePhone(css: string): string`, the CSS with those blocks removed;
  - the section header comment "Phones: quiet zine, contact sheets", which Tasks 2–4 append to inside the same block.

- [ ] **Step 1: Write the failing test `turns every photo grid into a contact sheet on phones`**

```ts
const phone = phoneCss(css);
// two columns, edge to edge, on the dark strip
expect(phone).toMatch(/\.gallery-grid,\s*\.gallery-grid--masonry\s*\{[^}]*grid-template-columns:\s*repeat\(2, 1fr\)/u);
expect(phone).toMatch(/\.gallery-grid\s*\{[^}]*margin-inline:\s*calc\(-1 \* var\(--space-lg\)\)[^}]*background:\s*var\(--kk-contact\)/u);
expect(phone).toMatch(/\.gallery-grid\s*\{[^}]*gap:\s*4px/u);
// no frame, paper, tilt or tape on thumbnails; no caption labels
expect(phone).toMatch(/\.gallery-item\.kk-thumb\s*\{[^}]*border:\s*0;[^}]*background:\s*none;[^}]*box-shadow:\s*none;[^}]*padding:\s*0;[^}]*transform:\s*none/u);
expect(phone).toMatch(/\.gallery-item\.kk-thumb:nth-child\(n\)\s*\{[^}]*transform:\s*none/u);
expect(phone).toMatch(/\.gallery-item\.kk-thumb::before,\s*\.gallery-item\.kk-thumb::after\s*\{[^}]*content:\s*none/u);
expect(phone).toMatch(/\.kk-thumb__labels\s*\{[^}]*display:\s*none/u);
// masonry stays tight: 4px instead of 2.75rem below each card
expect(phone).toMatch(/\.gallery-grid--masonry \.gallery-item\.kk-thumb\s*\{[^}]*margin-bottom:\s*4px/u);
// the label never takes part in grid placement
expect(phone).toMatch(/\.gallery-grid::before\s*\{[^}]*content:\s*'Kontaktbogen'[^}]*position:\s*absolute/u);
// focus stays visible without the paper card
expect(phone).toMatch(/\.gallery-item\.kk-thumb:focus-visible\s*\{[^}]*outline:/u);
// one token, light :root only; nothing of this outside the phone block
expect(css.split('--kk-contact:').length - 1).toBe(1);
expect(outsidePhone(css)).not.toMatch(/var\(--kk-contact\)|'Kontaktbogen'/u);
```

- [ ] **Step 2: Run it and watch it fail**

Run: `npx vitest run test/kiezkicker.test.ts -t "contact sheet"`
Expected: FAIL on the first `toMatch`.

- [ ] **Step 3: Implement**
  - Add the token `--kk-contact: #16110d;` to the light `:root`.
  - Append the section `/* Phones: quiet zine, contact sheets */ @media (max-width: 47.999em) { … }` with the rules the test names.
  - The strip gets `position: relative`, `padding: 4px`, and room on top for the label (about `1.7rem`).
  - The label is set in `var(--kk-font-stamp)`, about `0.7rem`, letter-spacing `0.2em`, uppercase, coloured `#e9dcc6`.
  - In grid mode (`.gallery-grid:not(.gallery-grid--masonry)`) the existing `aspect-ratio: 3 / 2` crop stays.
  - Masonry images keep `aspect-ratio: var(--kk-ratio, auto)`.

- [ ] **Step 4: Run it and watch it pass, then the full checks**

Run: `npx vitest run test/kiezkicker.test.ts`, then the checks command.
Expected: all green, including "never transforms or filters photos".

- [ ] **Step 5: Visual check**

Rebuild the demo, then take screenshots at 390px of `/photography/sample/`, `/` (recent shots), `/tags/abstract/` and `/locations/fehmarn-germany/`, in light and dark. Compare them with mock B (`$S/demo/dist/mockm/B-gallery.html`).

- [ ] **Step 6: Pin Review Focus 1, 2 and 4 with a scratch Playwright probe at 390px on `/photography/sample/`**
  - **Masonry:** every card's `getBoundingClientRect()` must not overlap another. Each image's rendered width/height must equal its `width`/`height` attributes within 1%. Sorting the cards by (top, left) must give DOM order for the first row.
  - **Lightbox:** a tap on the first thumbnail opens `.pswp`, and its caption contains "Antifa Area".
  - **One-photo grid:** screenshot a tag page with one photo, if the demo has one (otherwise use the location page with one photo) and look at it.

Expected: no overlaps, no crop, and the lightbox opens. Record the results in the ticket.

---

### Task 2: Front page

**Files:**
- Modify: the phone section in `themes/kiezkicker/assets/css/style.css`.
- Test: `test/kiezkicker.test.ts`, the new describe.

**Interfaces:**
- Consumes: `phoneCss`, `outsidePhone` and the phone section from Task 1.

- [ ] **Step 1: Write the failing test `sets the cover hero edge to edge with a typed caption on phones`**

```ts
const phone = phoneCss(css);
expect(phone).toMatch(/\.kk-cover__hero\s*\{[^}]*margin-inline:\s*calc\(-1 \* var\(--space-lg\)\)/u);
expect(phone).toMatch(/\.kk-cover \.hero__image\s*\{[^}]*border:\s*0;[^}]*box-shadow:\s*none/u);
expect(phone).toMatch(/\.kk-cover__new\s*\{[^}]*display:\s*none/u);
// the two cut-outs become one typewritten line, aligned with the text
expect(phone).toMatch(/\.kk-cover__headline\s*\{[^}]*display:\s*block;[^}]*padding-inline:\s*var\(--space-lg\)/u);
expect(phone).toMatch(/\.kk-cover__headline \.kk-cut\s*\{[^}]*font-family:\s*var\(--kk-font-type\)[^}]*background:\s*none[^}]*transform:\s*none/u);
expect(phone).toMatch(/\.kk-cover__headline \.kk-cut--light::before\s*\{[^}]*content:\s*' · '/u);
// the intro keeps the author's highlights
expect(phone).not.toMatch(/\.homepage-intro u\s*\{/u);
```

- [ ] **Step 2: Run it and watch it fail**

Run: `npx vitest run test/kiezkicker.test.ts -t "cover hero"`
Expected: FAIL.

- [ ] **Step 3: Implement** the rules in the phone section.
  - The title cut-out is `var(--kk-ink)`, `0.9rem`.
  - The `--light` cut-out is `var(--kk-ink-dim)`.
  - Both lose their border, background, padding and tilt, and run inline.
  - No photo `img` rule gets a `transform`. The hero image only loses its frame; check the existing `.kk-cover .hero__image` rule for its border and shadow.

- [ ] **Step 4: Run the test and the checks.** Expected: green.

- [ ] **Step 5: Visual check** of `/` at 320 and 390px in both modes, compared with mock A and B (`$S/demo/dist/mockm/A-home.html`, `B-home.html`): the hero runs edge to edge, and the caption line sits in the text column.

---

### Task 3: Photo page

**Files:**
- Modify: the phone section in `themes/kiezkicker/assets/css/style.css`.
- Test: `test/kiezkicker.test.ts`, the new describe.

**Interfaces:**
- Consumes: the helpers and the phone section from Task 1.

- [ ] **Step 1: Write the failing test `shows the photo page as photo plus a plain list on phones`**

```ts
const phone = phoneCss(css);
// photo: no frame, one strip of tape kept
expect(phone).toMatch(/\.photo-detail__image img\s*\{[^}]*border:\s*0;[^}]*box-shadow:\s*none/u);
expect(phone).toMatch(/\.photo-detail__image::after\s*\{[^}]*content:\s*none/u);
expect(phone).not.toMatch(/\.photo-detail__image::before\s*\{[^}]*content:\s*none/u);
expect(phone).toMatch(/\.photo-detail__title\s*\{[^}]*font-size:\s*1\.9rem/u);
// the card becomes a plain list, field names kept
expect(phone).toMatch(/\.kk-card\s*\{[^}]*background:\s*none;[^}]*border:\s*0;[^}]*box-shadow:\s*none;[^}]*padding:\s*0;[^}]*transform:\s*none/u);
expect(phone).toMatch(/\.kk-card::before\s*\{[^}]*content:\s*none/u);
expect(phone).toMatch(/\.kk-card \.photo-meta li\s*\{[^}]*border-bottom:\s*1px dashed var\(--kk-rule\)/u);
expect(phone).not.toMatch(/\.photo-meta__label\s*\{[^}]*display:\s*none/u);
expect(phone).toMatch(/\.kk-card \.kk-stamp\s*\{[^}]*display:\s*none/u);
// stickers flat
expect(phone).toMatch(/\.kk-card \.photo-meta__tags a\.tag\.kk-sticker(?::nth-of-type\(n\))?\s*\{[^}]*transform:\s*none;[^}]*box-shadow:\s*none/u);
// metadata still all there
const $ = await page(site, 'photography/sample/sample-01/index.html');
expect($('.kk-card .photo-meta__label').length).toBeGreaterThanOrEqual(7);
```

- [ ] **Step 2: Run it and watch it fail.** Run: `npx vitest run test/kiezkicker.test.ts -t "plain list"`. Expected: FAIL.

- [ ] **Step 3: Implement** the rules in the phone section.
  - **Lined paper:** the card's lined background is a `background-image` on `.kk-card`, so `background: none` removes it. Check that nothing on `.kk-card .photo-meta` paints the lines again.
  - **Tag row:** its label is positioned absolutely on the desktop (`.kk-card .photo-meta__tags-row .photo-meta__label`). Put it back into the flow on phones, so the field name "Tags" shows like the others.
  - **Card heading:** `.kk-card__title` becomes a small typed heading: `var(--kk-font-type)`, `0.75rem`, letter-spacing `0.15em`, `var(--kk-ink-dim)`, no border.

- [ ] **Step 4: Run the test and the checks.** Expected: green.

- [ ] **Step 5: Visual check** of `/photography/sample/sample-01/` at 320 and 390px in both modes, compared with mock A (`$S/demo/dist/mockm/A-photo.html`).

---

### Task 4: Blog index

**Files:**
- Modify: the phone section in `themes/kiezkicker/assets/css/style.css`.
- Test: `test/kiezkicker.test.ts`, the new describe.

**Interfaces:**
- Consumes: the helpers and the phone section from Task 1.

- [ ] **Step 1: Write the failing test `calms the blog index on phones`**

```ts
const phone = phoneCss(css);
expect(phone).toMatch(/\.kk-lead__photo\s*\{[^}]*background:\s*none;[^}]*border:\s*0;[^}]*padding:\s*0;[^}]*box-shadow:\s*none;[^}]*transform:\s*none/u);
expect(phone).not.toMatch(/\.kk-lead__photo::before\s*\{[^}]*content:\s*none/u); // tape kept
expect(phone).toMatch(/\.kk-lead \.kk-sticker,\s*\.kk-posts \.kk-sticker\s*\{[^}]*transform:\s*none;[^}]*box-shadow:\s*none/u);
```

The `.kk-sticker:nth-of-type(even)` tilt has higher specificity than `.kk-sticker`. Match it explicitly in the implementation, and extend the regex accordingly if you add a second selector.

- [ ] **Step 2: Run it and watch it fail.** Run: `npx vitest run test/kiezkicker.test.ts -t "blog index on phones"`. Expected: FAIL.

- [ ] **Step 3: Implement** the rules in the phone section. Find the right container class for the stickers in `themes/kiezkicker/templates/blog-index.html` (`.post-list__tags` sits inside `.kk-lead` and `.kk-posts__meta`). The test above assumes `.kk-lead` and `.kk-posts`; keep the test and the selector in step.

- [ ] **Step 4: Run the test and the checks.** Expected: green.

- [ ] **Step 5: Visual check** of `/blog/` at 390px in both modes.

---

### Task 5: Proof, docs, ticket

**Files:**
- Modify: `docs/theming.md` (the Kiezkicker bullet list), `CHANGELOG.md` (the Kiezkicker entry under Unreleased) and the ticket file.
- Scratch: `$S/after/`, and the diff output.

**Interfaces:**
- Consumes: `$S/baseline/` from Task 0.

- [ ] **Step 1: Pixel comparison for desktop and tablet**

Run `baseline.cjs` into `$S/after/`, then for each pair: `compare -metric AE $S/baseline/X.png $S/after/X.png null: 2>&1`.
Expected: `0` for all 48 pairs. Any non-zero result means a rule leaked out of the phone block: find it and fix it.

- [ ] **Step 2: Boundary and overflow**
  - Take screenshots of `/photography/sample/` and `/` at 767 and 768px. Expected: a contact sheet plus burger at 767px, the framed desktop grid at 768px.
  - Run the overflow audit (`$S/pw/audit.cjs`) on all 12 pages at 320, 360, 390 and 767px, light and dark. Expected: "no issues".

- [ ] **Step 3: Editorial guard**

Run: `git diff main --stat -- themes/editorial`.
Expected: empty output. The existing "editorial is untouched" test is part of the checks.

- [ ] **Step 4: Docs**
  - `docs/theming.md`: add one bullet to the Kiezkicker list: "**On phones** (below 48em) the zine gets quieter: photo grids become two-column contact sheets edge to edge, the cover photo runs full width with a typed caption, and the photo page shows the photo and a plain list of its data."
  - `CHANGELOG.md`: append one sentence to the Kiezkicker entry: "On phones, galleries are contact sheets and the pages are calmer."

- [ ] **Step 5: Final checks and ticket**

Run the checks command. Expected: green.

Tick the ticket's checklist and add a "Summary of Changes". Leave everything uncommitted, and show the maintainer the screenshots in both modes for `/`, `/photography/sample/`, `/photography/sample/sample-01/` and `/blog/`.
