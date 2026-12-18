# Kiezkicker Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `themes/kiezkicker/`, a second built-in theme with a 90s/2000s Kiez fanzine look, plus a test suite that checks every built-in theme against the theme contract.

**Architecture:** Kiezkicker starts as a verbatim copy of `themes/editorial/` and is reshaped template by template; themes share nothing. Two small, additive core changes feed it data (`galleries` on the homepage, a `build_month` global). A new theme-contract suite discovers `themes/*/manifest.yaml` and runs build, markup-contract and recovery round-trip checks for each theme.

**Tech Stack:** TypeScript (strict, ESM), Nunjucks templates, plain CSS with custom properties, vanilla JS, Vitest, cheerio (already a dependency, used by `src/recover/`) for HTML assertions.

**Spec:** `docs/superpowers/specs/2026-12-18-kiezkicker-theme-design.md`

## Global Constraints

- Branch `feat/kiezkicker-theme`; never commit on `main`; never push. Every commit message is `<type>(<scope>): <description> [obscura-fbhy]` with the `Co-Authored-By` trailer; the ticket file `.beans/obscura-fbhy--*.md` is committed with the code it tracks.
- Photos are never filtered: no `filter`, `mix-blend-mode`, overlay or `transform` on photo `<img>` elements on photo pages, in the lightbox, or on the homepage hero. Thumbnails may sit on rotated paper; the rotation lives on the paper wrapper, not on the `<img>`.
- Colours: paper `#f6f3ed`, light paper `#fffdf8`, ink `#3f3125`, dim ink `#7a6753`, brown `#604734`, red `#e2001a`, rule `#cfc5b4`. Red only for stamps, stickers, highlights, selection, the active-menu marker.
- House rules: sharp corners, 2px ink borders, hard shadows `5px 5px 0` at ~24% ink, rotation only on decoration.
- Fonts self-hosted in `themes/kiezkicker/assets/fonts/`, `woff2` only, `font-display: swap`, Latin subset incl. ÄÖÜäöüß: Anton (headlines), Special Elite (typewriter labels), Courier Prime (body), Stardos Stencil (stamps). Licence text next to the files. No request to any third-party host.
- No club crest, skull or club name anywhere in the theme.
- Language: English for anything visitors need to read; German only as decoration ("Ausgabe", "gegen Spende", "Karteikarte · Foto", "NEU!", "Inhalt", "ABSEITS!", stamp texts).
- Photo metadata labels stay exactly `Date`, `Camera`, `Lens`, `Settings`, `Location`, `Photographer`, `License`, `Tags`, each label/value pair in one parent inside `.photo-meta`.
- Recovery selectors (spec, "Contracts Kiezkicker must keep") keep their meaning and text content.
- Responsive: mobile-first, no horizontal scrolling down to 320px, nothing depends on hover, tap targets ≥44×44px.
- New Kiezkicker-only classes use the prefix `kk-`. Editorial classes kept for recovery or JS keep their names.
- Dark mode ("Flutlicht"): same mechanism as editorial (`prefers-color-scheme` + stored choice); text contrast meets WCAG AA.

## Review Focus

- **Sub-path deployments (`base_url` with a path, e.g. `https://example.com/photos/`)** — fonts and images referenced from CSS must load; a reasonable user expects the theme to work under a sub-path like editorial does. Test in Task 1 (every theme).
- **A site with fewer than three listed galleries, or none** — the cover shows what exists and never an empty "01" row. Test in Task 5.
- **A photo with almost no metadata** — the index card shows only the rows that exist; no blank rows, no empty card frame. Test in Task 7.
- **Site titles with umlauts, ampersands or spaces** — the ransom-note title must read exactly as `site.title` (recovery and screen readers depend on it). Test in Task 4.
- **No hero photo available** (no landscape photos) — the cover renders masthead and contents without an empty hero frame. Test in Task 5.

---

## File Structure

| Path | Responsibility |
|---|---|
| `test/helpers/themes.ts` (new) | `builtinThemes()` discovery and `buildFixtureWithTheme()` for theme-parameterised tests |
| `test/theme-contract.test.ts` (new) | Theme contract checks, run once per built-in theme |
| `test/recover/roundtrip.test.ts` (modify) | Round trip runs once per built-in theme |
| `test/kiezkicker.test.ts` (new) | Kiezkicker-specific logic: issue line, contents, ransom title, card rows, sticker wall |
| `test/rendering-homepage.test.ts` (new) | Core: `galleries` in the homepage context, `build_month` global |
| `src/rendering.ts` (modify) | `galleries` in homepage context, `build_month` global, fix loader comment |
| `themes/kiezkicker/manifest.yaml` (new) | Theme metadata |
| `themes/kiezkicker/templates/*` (new, from editorial) | All 14 rendered templates + `base.html` + `partials/` |
| `themes/kiezkicker/assets/css/style.css` (new) | Tokens, paper, frame, page styles, responsive rules, Flutlicht |
| `themes/kiezkicker/assets/css/lightbox.css` (new) | Label-tape captions in PhotoSwipe |
| `themes/kiezkicker/assets/css/fonts.css` (new) | `@font-face` rules, relative `url(../fonts/…)` |
| `themes/kiezkicker/assets/fonts/*` (new) | woff2 files + licence texts |
| `themes/kiezkicker/assets/js/lightbox.js`, `assets/images/favicon.svg` (new) | Copied from editorial; favicon redrawn (⚽ on paper, no club marks) |
| `docs/theming.md`, `README.md`, `docs/content-model.md`, `CHANGELOG.md` (modify) | Documentation |

---

### Task 1: Theme-contract test suite (editorial only for now)

**Files:**
- Create: `test/helpers/themes.ts`
- Create: `test/theme-contract.test.ts`

**Interfaces:**
- Produces:
  - `builtinThemes(): string[]` — names of subfolders of `themes/` that contain `manifest.yaml`, sorted. Synchronous (uses `readdirSync`/`existsSync`), so it can feed `describe.each` at module load.
  - `buildFixtureWithTheme(theme: string, options?: { siteYaml?: Record<string, unknown>; prepare?: (workDir: string) => Promise<void> }): Promise<{ workDir: string; distDir: string; result: BuildResult }>` — copies `test/fixtures/site` to a fresh `mkdtemp` dir under `os.tmpdir()`, merges `{ theme, ...options.siteYaml }` into `site/config/site.yaml` (parse and re-serialise with `yaml`), creates `themes/` and symlinks `themes/<theme>` to the real built-in theme, runs `options.prepare?.(workDir)`, then `build(workDir)`.
  - `removeWorkDir(workDir: string): Promise<void>`.
  - `REQUIRED_TEMPLATES: readonly string[]` — the 14 names from the spec (`homepage.html` … `sitemap.xml`).

- [ ] **Step 1: Write the failing tests** in `test/theme-contract.test.ts`, one `describe.each(builtinThemes())('theme %s', …)` block building the fixture once in `beforeAll` (timeout 60 s) and once more with `siteYaml: { base_url: 'https://test.example.com/sub/' }` for the sub-path test. Tests:
  - `has every required template` — each of `REQUIRED_TEMPLATES` exists in `themes/<theme>/templates/`.
  - `builds successfully` — `result.success === true`.
  - `renders every sitemap URL, the 404 page and the feed` — every `<loc>` in `dist/sitemap.xml`, mapped from `https://test.example.com/…` to `dist/…/index.html`, exists; `dist/404.html` and `dist/feed.xml` exist.
  - `emits the generator tag on every page` — every `.html` file in `dist/` has `meta[name="generator"]` with `content` starting `Obscura `, `data-theme` equal to the theme name and a non-empty `data-version`.
  - `emits the responsive viewport tag on every page` — every `.html` file has `meta[name="viewport"]` whose `content` contains `width=device-width`.
  - `makes no third-party requests` — in every `.html` file, no `link[href]`, `script[src]`, `img[src]` or `source[srcset]` starts with `http://` or `https://` unless it starts with the site's `base_url`; in every `.css` file under `dist/assets/theme/`, no `@import` and no `url(http`.
  - `uses relative asset URLs in CSS` — no `url(/` in any `.css` under `dist/assets/theme/` (sub-path build).
  - `keeps the recovery hooks` — with cheerio, on the fixture output:
    - every page: `header .site-title a` text starts with `Test Site`; `nav.site-nav > a[href]` ≥ 1; `footer .site-credit` exists.
    - `index.html`: `img.hero__image` exists.
    - `photography/test-gallery/index.html`: `h1` text is `Test Gallery`; `.page-subtitle` or `.gallery-content` exists.
    - `photography/test-gallery/test-photo/index.html`: `.photo-detail__title` text `Test Photo`; `.photo-detail__image img[src]` exists; for each of `Date`, `Camera`, `Location`, `Tags` a `.photo-meta__label` with exactly that text exists and its parent has a `.photo-meta__value`; the `Tags` value contains `a.tag` with text `test`.
    - `blog/hello-world/index.html`: `article h1` text `Hello World`; `article time[datetime]`; `.post-body` contains `div.photo-card a[href]`; `.post-list__tags .tag` text `test`.
    - `about/index.html` (check the real route in `dist/` first): `.page-body` exists.

- [ ] **Step 2: Run** `npx vitest run test/theme-contract.test.ts`. Expected: all tests pass for `editorial`. Any failure is a real contract gap in editorial: stop and report it rather than weakening the assertion.

- [ ] **Step 3: Run the full checks**: `npm run typecheck && npm run lint && npm test`. Expected: all green.

- [ ] **Step 4: Commit** `test(theme): add a contract suite that runs every built-in theme [obscura-fbhy]`.

---

### Task 2: Recovery round trip for every theme

**Files:**
- Modify: `test/recover/roundtrip.test.ts`

**Interfaces:**
- Consumes: `builtinThemes()`, `buildFixtureWithTheme()`, `removeWorkDir()` from Task 1.

- [ ] **Step 1: Parameterise** the existing test: wrap the `beforeAll`/`afterAll`/`describe` in `describe.each(builtinThemes())('site recovery round-trip (%s)', (theme) => …)`. Build with `buildFixtureWithTheme(theme)` instead of the hand-written copy and symlink. Replace the two hard-coded `'editorial'` values: `expect(id.theme).toBe(theme)` and the rebuild symlink uses `themes/<theme>`. Compare `recoveredSite.theme` against `theme`. Keep every other assertion unchanged.

- [ ] **Step 2: Run** `npx vitest run test/recover/roundtrip.test.ts`. Expected: PASS for `editorial`.

- [ ] **Step 3: Commit** `test(recover): run the round trip for every built-in theme [obscura-fbhy]`.

---

### Task 3: Core data for themes, and the Kiezkicker scaffold

**Files:**
- Modify: `src/rendering.ts` (`createRenderingEngine`, `renderHomepage`, comment at the `FileSystemLoader`)
- Create: `test/rendering-homepage.test.ts`
- Create: `themes/kiezkicker/` (copy of `themes/editorial/`), `themes/kiezkicker/manifest.yaml`
- Create: `test/kiezkicker.test.ts`

**Interfaces:**
- Produces:
  - Homepage template variable `galleries: readonly Gallery[]` — listed galleries only, in `galleries.yaml` order.
  - Global `build_month: string` — the build's local month as `MM/YYYY` (e.g. `12/2026`), computed alongside `build_timestamp` with local getters.
  - Theme `kiezkicker` that passes Tasks 1 and 2 unchanged.

- [ ] **Step 1: Write failing tests** in `test/rendering-homepage.test.ts`, using `createRenderingEngine` with a temp templates dir holding a one-line `homepage.html` (`{% for g in galleries %}{{ g.slug }},{% endfor %}|{{ build_month }}`) and calling `renderHomepage`:
  - `passes only listed galleries, in config order` — given galleries `b` (listed), `hidden` (unlisted), `a` (listed) → output starts `b,a,|`.
  - `exposes build_month as MM/YYYY` — with `vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 18, 23, 0))` → output ends `|12/2026`.

- [ ] **Step 2: Run** `npx vitest run test/rendering-homepage.test.ts`. Expected: FAIL (`galleries` empty, `build_month` empty).

- [ ] **Step 3: Implement** both in `src/rendering.ts`; replace the comment "Template search order: theme templates first, then fallback base templates." with one that says only the active theme's `templates/` folder is searched.

- [ ] **Step 4: Run** the test again. Expected: PASS.

- [ ] **Step 5: Scaffold the theme**: `cp -R themes/editorial themes/kiezkicker`; write `manifest.yaml` with `name: kiezkicker`, `description: "A 90s Kiez fanzine: paper, tape, label maker and typewriter"`, `version: "1.0.0"`, `author: Obscura`.

- [ ] **Step 6: Run** `npx vitest run test/theme-contract.test.ts test/recover/roundtrip.test.ts`. Expected: every test runs twice (editorial, kiezkicker) and passes.

- [ ] **Step 7: Start** `test/kiezkicker.test.ts` with one `beforeAll` building the fixture via `buildFixtureWithTheme('kiezkicker')`, and this test:
  - `loads as a built-in theme` — `loadTheme([resolve('themes')], 'kiezkicker')` returns `manifest.name === 'kiezkicker'`.

  Run it; expected PASS.

- [ ] **Step 8: Run** `npm run typecheck && npm run lint && npm test`, then commit `feat(theme): scaffold the kiezkicker theme and pass galleries and build_month to templates [obscura-fbhy]`.

---

### Task 4: Fonts, tokens and the site frame

**Files:**
- Create: `themes/kiezkicker/assets/fonts/` (`anton-regular.woff2`, `special-elite-regular.woff2`, `courier-prime-regular.woff2`, `courier-prime-bold.woff2`, `stardos-stencil-bold.woff2`, licence files `OFL-*.txt` or the font's actual licence), `assets/css/fonts.css`
- Modify: `themes/kiezkicker/templates/base.html`, `assets/css/style.css`, `assets/images/favicon.svg`
- Test: `test/kiezkicker.test.ts`

**Interfaces:**
- Produces (used by later tasks): CSS custom properties `--kk-paper`, `--kk-paper-light`, `--kk-ink`, `--kk-ink-dim`, `--kk-brown`, `--kk-red`, `--kk-rule`, `--kk-shadow`, `--kk-font-head`, `--kk-font-type`, `--kk-font-body`, `--kk-font-stamp`; utility classes `.kk-cut` (cut-out headline block), `.kk-tape` (packing-tape strip, used via pseudo-elements), `.kk-label` and `.kk-label--red` / `.kk-label--brown` (label-maker tape), `.kk-sticker` and `.kk-sticker--red` / `.kk-sticker--brown` (die-cut sticker), `.kk-stamp` (rubber stamp).

- [ ] **Step 1: Write failing tests** in `test/kiezkicker.test.ts`:
  - `renders the ransom-note title with the exact site title` — build with `siteYaml: { title: 'Öl & Kiez Fotos' }`; `header .site-title a` contains `span.kk-ransom__l` elements, and the text of `header .site-title a` (excluding `.site-title__separator` and `.site-title__subtitle`) equals `Öl & Kiez Fotos`. Spaces render as their own span or text node, never collapse.
  - `ships its fonts and loads no external fonts` — `dist/assets/theme/fonts/` contains the five `.woff2` files; `dist/assets/theme/css/fonts.css` has five `@font-face` rules, each with `font-display: swap` and a relative `url(../fonts/…)`.
  - `uses a ball as the theme toggle` — `.theme-toggle` exists and its accessible label contains `Flutlicht`.

- [ ] **Step 2: Run** `npx vitest run test/kiezkicker.test.ts`. Expected: the three new tests FAIL.

- [ ] **Step 3: Add the fonts**: download each family from its upstream source (Google Fonts repository on GitHub), confirm and copy its licence, subset to Latin + ÄÖÜäöüß with `pyftsubset` (fonttools) or `glyphhanger`, write `fonts.css`. Note each font's licence and source in `assets/fonts/README.md`.

- [ ] **Step 4: Build the frame** in `base.html` and `style.css`, following the spec's "Site frame" and "Dark mode" sections and the approved mockup (`.superpowers/brainstorm/29931-1797632835/content/zine-v2.html`): tokens, photocopy speckle on a fixed `pointer-events: none` pseudo-element, barrier-tape stripes top and bottom, ransom-note title (letters cycle through a fixed set of 7 cut-out styles by position, `nth-child(7n+k)`), double rules, red marker circle on the active nav link, ⚽ toggle with label "Toggle Flutlicht (dark mode)", mobile nav toggle restyled, footer keeps `.site-credit` and `.social-links`. Flutlicht colour set under the same selectors editorial uses for dark mode.

- [ ] **Step 5: Run** `npx vitest run test/kiezkicker.test.ts test/theme-contract.test.ts`. Expected: PASS.

- [ ] **Step 6: Commit** `feat(theme): kiezkicker fonts, colours and site frame [obscura-fbhy]`.

---

### Task 5: Homepage as a cover

**Files:**
- Modify: `themes/kiezkicker/templates/homepage.html`, `assets/css/style.css`
- Test: `test/kiezkicker.test.ts`

**Interfaces:**
- Consumes: `galleries`, `build_month` (Task 3); `.kk-cut`, `.kk-sticker`, `.kk-tape`, `.kk-label` (Task 4).
- Produces: `.kk-thumb` pasted-thumbnail markup (wrapper around editorial's `.gallery-item`, see Task 6), first used by recent shots.

- [ ] **Step 1: Write failing tests** (all with `vi.setSystemTime(new Date(2026, 11, 18))` before building):
  - `shows the issue line from the build month` — `.kk-issue` text contains `Ausgabe 12/2026` and `gegen Spende`.
  - `lists the first three listed galleries on the cover` — `prepare` adds listed galleries `g2`, `g3`, `g4` (each one copied fixture photo) to `galleries.yaml` after `test-gallery`, plus the existing unlisted `post-assets`; `.kk-contents__item` count is 3; their `a[href]` end in `/photography/test-gallery/`, `/g2/`, `/g3/`; numbers read `01`, `02`, `03`; `.kk-contents__count` of the first reads `1 photo`.
  - `shows only existing galleries when fewer than three are listed` — plain fixture: exactly one `.kk-contents__item`.
  - `omits the contents when no gallery is listed` — `prepare` sets `listed: false` on every gallery: no `.kk-contents` element at all.
  - `puts the hero title on cut-out blocks` — `.kk-cover__headline .kk-cut` first text `Test Photo`; second contains `Berlin, Germany` and `2024`.
  - `renders the cover without a hero when there is none` — `prepare` replaces the test photo with a portrait image (generate 80×100 with sharp): no `img.hero__image`, no `.kk-cover__hero` element, `.kk-masthead` present.
  - `keeps intro and recent shots after the cover` — `prepare` writes `site/content/pages/index.md` with the body `Hello intro`; `section.homepage-intro` contains it and comes after `.kk-cover` in document order; `.gallery-grid .kk-thumb` ≥ 1.

- [ ] **Step 2: Run** them. Expected: FAIL.

- [ ] **Step 3: Implement** `homepage.html` per the spec's homepage sketch: `.kk-cover` > `.kk-masthead` (title, `.hero__subtitle` when set, `.kk-issue`), `.kk-cover__hero` (only with a hero; `img.hero__image` untouched, `.kk-cover__headline` with two `.kk-cut`, `.kk-sticker` "NEU!"), `.kk-contents` (only when `galleries` is non-empty; up to three `.kk-contents__item`); then `section.homepage-intro`; then recent shots with cut-out heading, layout toggle, "All galleries" link and `.kk-thumb` items. Mobile: headline blocks below the hero, contents stacked.

- [ ] **Step 4: Run** the tests and the contract suite. Expected: PASS.

- [ ] **Step 5: Commit** `feat(theme): kiezkicker homepage as a zine cover [obscura-fbhy]`.

---

### Task 6: Galleries, gallery index and tag/location pages

**Files:**
- Modify: `themes/kiezkicker/templates/gallery.html`, `gallery-index.html`, `tag.html`, `location.html`, `assets/css/style.css`, `assets/css/lightbox.css`
- Test: `test/kiezkicker.test.ts`

**Interfaces:**
- Consumes: `.kk-thumb`, `.kk-label*`, `.kk-cut`, `.kk-tape` (Tasks 4–5).
- Produces: `.kk-thumb` = paper wrapper holding editorial's `a.gallery-item` (all `data-pswp-*` attributes unchanged) plus `.kk-thumb__labels` with `.kk-label` (title) and `.kk-label.kk-label--brown` (location · year).

- [ ] **Step 1: Write failing tests**:
  - `pastes gallery thumbnails with label tape` — on `photography/test-gallery/index.html`: `.kk-thumb` count equals the gallery's photo count; first `.kk-thumb .kk-label` text `Test Photo`; `.kk-label--brown` contains `Berlin, Germany`; the `a.gallery-item` keeps `data-pswp-src`, `data-pswp-width`, `data-pswp-height`.
  - `never transforms or filters thumbnail images` — in `dist/assets/theme/css/style.css`, no rule whose selector ends in `img` inside `.kk-thumb`, `.photo-detail__image`, `.hero__image` or `.pswp` sets `transform`, `filter` or `mix-blend-mode` (parse with a simple regex over rule blocks).
  - `renders the gallery index as a table of contents` — on `photography/index.html`: `h1` contains `Inhalt`; one `.kk-toc__row` per listed gallery with `.kk-toc__num` `01`, `.kk-toc__title` `Test Gallery`, `.kk-toc__count` `1 photo`, and an `img` cover.
  - `uses pasted thumbnails on tag and location pages` — `tags/test/index.html` and the location page for Berlin each contain ≥ 1 `.kk-thumb`.

- [ ] **Step 2: Run** them. Expected: FAIL.

- [ ] **Step 3: Check the JS selectors first**: `assets/js/lightbox.js` and the layout-toggle script in `base.html` must find `a.gallery-item` as a descendant of `.gallery-grid`, not only as a direct child; adjust Kiezkicker's copies if they rely on child selectors. Then open the gallery in the browser and confirm the lightbox opens and the grid/masonry switch works.

- [ ] **Step 4: Implement** per the spec's "Gallery index", "Gallery", "Lightbox" and "Tag and location pages" sections: rotations by position (−1.6°, +1.1°, −0.6° on desktop, ≤0.8° below 40em), two tape strips, straighten only inside `@media (hover: hover)`, grid 1→2→3 columns, masonry supported; lightbox caption on label tape, PhotoSwipe UI otherwise as editorial. TOC rows: leader dots hidden and cover above the row below 40em.

- [ ] **Step 5: Run** tests and contract suite. Expected: PASS.

- [ ] **Step 6: Commit** `feat(theme): kiezkicker galleries with pasted-in thumbnails [obscura-fbhy]`.

---

### Task 7: Photo page with index card and stickers

**Files:**
- Modify: `themes/kiezkicker/templates/photo.html`, `assets/css/style.css`
- Test: `test/kiezkicker.test.ts`

**Interfaces:**
- Consumes: `.kk-sticker*`, `.kk-stamp`, `.kk-tape` (Task 4).

- [ ] **Step 1: Write failing tests**:
  - `shows metadata on an index card` — on the test photo page: `.photo-meta.kk-card` exists; its heading `.kk-card__title` text `Karteikarte · Foto`; `.kk-stamp` text `15 JUN 2024`.
  - `follows photo_display_fields` — build with `siteYaml: { photo_display_fields: ['-camera'] }`: no `.photo-meta__label` with text `Camera`; `Location` still present.
  - `puts tag stickers on the card` — the `Tags` row is the last child of `.photo-meta`; its `a.tag` elements also carry `kk-sticker`.
  - `shows only existing rows for a sparse photo` — `prepare` adds `bare.jpg` with sidecar `title: Bare`: on its page, every `.photo-meta__value` has non-empty text, and there is no `Camera`, `Lens`, `Settings` or `Tags` row; when no row at all remains, `.kk-card` is absent.
  - `uses German month abbreviations on the stamp` — `prepare` adds `winter.jpg` (copy of the test photo) with sidecar `title: Winter` and `date: 2019-12-20`; on its page `.kk-stamp` reads `20 DEZ 2019` (month table `JAN FEB MÄR APR MAI JUN JUL AUG SEP OKT NOV DEZ`, set in the template).

- [ ] **Step 2: Run** them. Expected: FAIL.

- [ ] **Step 3: Implement** per the spec's "Photo page" section: photo straight and untouched, caption typewritten, card beside the photo from 64em and below it (unrotated) on smaller screens, red header rule, tape strip, stamp from `photo.metadata.date`, tag stickers overlapping the card's bottom edge, hand-drawn prev/next arrows.

- [ ] **Step 4: Run** tests and contract suite. Expected: PASS.

- [ ] **Step 5: Commit** `feat(theme): kiezkicker photo page with index card and stickers [obscura-fbhy]`.

---

### Task 8: Blog, pages, sticker walls and 404

**Files:**
- Modify: `themes/kiezkicker/templates/blog-index.html`, `blog-post.html`, `page.html`, `tag-index.html`, `location-index.html`, `404.html`, `assets/css/style.css`
- Test: `test/kiezkicker.test.ts`

- [ ] **Step 1: Write failing tests**:
  - `renders the tag index as a sticker wall` — `tags/index.html`: `.kk-sticker-wall a.kk-sticker` one per tag, each with `.kk-sticker__count`; the `test` sticker links to `tags/test/` and its `.kk-sticker__count` equals the number of photos tagged `test` in the build (read it from `tags/test/index.html`'s `.kk-thumb` count); every sticker has one of the classes `kk-sticker--s`, `kk-sticker--m`, `kk-sticker--l`.
  - `renders the location index as a sticker wall` — same shape on `locations/index.html`.
  - `says ABSEITS on the 404 page` — `404.html` `h1` text `ABSEITS!`, and an `a[href]` to the homepage.
  - `tapes photo cards in posts` — `dist/assets/theme/css/style.css` contains a rule for `.photo-card` (styling only; markup is core's).

- [ ] **Step 2: Run** them. Expected: FAIL.

- [ ] **Step 3: Implement** per the spec: size steps by thirds of the maximum photo count (`s` ≤ ⅓, `m` ≤ ⅔, `l` above), largest step capped below 40em; typewritten bodies with `.kk-cut` headlines; tags as stickers on posts.

- [ ] **Step 4: Run** tests and contract suite. Expected: PASS.

- [ ] **Step 5: Commit** `feat(theme): kiezkicker blog, pages, sticker walls and 404 [obscura-fbhy]`.

---

### Task 9: Responsive and visual pass

**Files:**
- Modify: `themes/kiezkicker/assets/css/style.css`, templates as needed
- Create: `docs/assets/kiezkicker-01.jpg` (screenshot for the docs)

- [ ] **Step 1: Build a demo**: `npm run init` into a temp copy (or use `examples/default-site`), set `theme: kiezkicker`, `npm run dev`.

- [ ] **Step 2: Check each page type** (homepage, gallery index, gallery in grid and masonry, photo, lightbox, blog index, post with photo card, page, tag index, tag page, location index, 404) at 320, 375, 768, 1024 and 1440px, light and Flutlicht, in browser device emulation. Pass criteria per page: no horizontal scrollbar; no clipped text; nav reachable via the toggle below the nav breakpoint; ⚽ toggle ≥44×44px; nothing needs hover; photos untouched; contrast AA (browser devtools contrast check on body text, labels, stickers in both modes). Also a site title of 40 characters at 320px.

- [ ] **Step 3: Fix** what fails; rerun `npm test`.

- [ ] **Step 4: Take** one desktop screenshot of the homepage (light) for `docs/assets/kiezkicker-01.jpg`, ≤ 300 KB.

- [ ] **Step 5: Commit** `fix(theme): kiezkicker responsive pass [obscura-fbhy]`, listing the checked widths and modes in the body.

---

### Task 10: Documentation and ticket wrap-up

**Files:**
- Modify: `docs/theming.md`, `README.md`, `docs/content-model.md`, `CHANGELOG.md`, `.beans/obscura-fbhy--*.md`, `.beans/comagen-9hw1--*.md`

- [ ] **Step 1: `docs/theming.md`**: Kiezkicker section (what it is, screenshot, `theme: kiezkicker`); complete template list incl. `tag.html`, `tag-index.html`, `location.html`, `location-index.html`, `partials/`; template variables `galleries` (homepage) and `build_month` (global); a "Rules every theme must follow" section: responsive checklist from the spec, generator tag, recovery hooks table and exact metadata labels, no third-party requests, relative CSS URLs; note that `npm test` runs the contract suite for every built-in theme.

- [ ] **Step 2: `README.md`** feature list and tree name both themes; **`docs/content-model.md`** `theme` row mentions `editorial` and `kiezkicker`; **`CHANGELOG.md`** Unreleased: Added — Kiezkicker theme, theme-contract tests, `galleries`/`build_month` template variables.

- [ ] **Step 3: Tickets**: tick all items in `obscura-fbhy`, add `## Summary of Changes`, set `completed`; set `comagen-9hw1` to `completed` with a summary pointing to `obscura-fbhy` and the spec.

- [ ] **Step 4: Run** `npm run typecheck && npm run lint && npm run format:check && npm test` and `TZ=Pacific/Auckland npm test`. Expected: all green.

- [ ] **Step 5: Commit** `docs(theme): document kiezkicker and the theme rules [obscura-fbhy]`.
