# Newspaper Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `themes/newspaper/`, a third built-in theme in broadsheet style with picture spreads for galleries, plus one core variable (`galleries` on gallery pages).

**Architecture:** A self-contained theme folder (ADR-020) with Nunjucks templates, one stylesheet, bundled fonts and the shared lightbox script. Spreads are cut in the template with `batch(6)` and sized in CSS from each photo's aspect ratio; no layout script. The only core change passes the listed galleries to `gallery.html`.

**Tech Stack:** Nunjucks templates, plain CSS (custom properties, container queries, subgrid, `clamp()`), Vitest + cheerio + sharp for tests, fonttools (`pyftsubset`, `fonttools varLib.instancer`) in a scratchpad venv for the fonts.

**Spec:** `docs/superpowers/specs/2026-12-21-newspaper-theme-design.md` (approved 2026-12-21). Mocks: the private artifact linked in `obscura-uor3`, rounds 1–4; where they disagree with the spec, the spec wins.

## Global Constraints

- Branch `feat/newspaper-theme`. **No commits and no pushes**: every task ends at a checkpoint with all checks green and the work uncommitted. The maintainer commits on request.
- Checks: `npm run typecheck && npm run lint && npm run format:check && npm test`. Never run Prettier on Nunjucks templates.
- TypeScript strict, no `any`, ESM with `.js` import extensions, `readonly` types.
- `theme: newspaper` in `site.yaml` is the only setting. No translated labels: English.
- No third-party requests: fonts are bundled. Fraunces (variable, weight 300–900, optical size 9–144, roman and italic) and JetBrains Mono (400, 600), OFL, subset to `U+0020-007E,U+00A0-00FF,U+0152-0153,U+00B7,U+2013-2014,U+2018-201E,U+2022,U+2026,U+20AC,U+2190-2193` (the range Kiezkicker used), WOFF2, licences shipped.
- Palette tokens `--np-*`, exact values from the spec's palette table, both editions.
- No photo filters (no greyscale, tint or grain). No invented content. No pagination.
- Responsive from 320px, mobile-first, nothing depends on hover. Width ranges in `em`: S < 30em, M 30–48em, L 48–64em, XL ≥ 64em; page capped at about 78em.
- Every recovery hook from the spec's Recovery section stays; the shared contract (`test/theme-contract.test.ts`) and the round trip (`test/recover/roundtrip.test.ts`) pick the theme up automatically and must pass unchanged.
- The untracked `site/` is never committed, moved or deleted.

## Review Focus

1. **Galleries whose size is a multiple of six** (6, 12): no empty trailing spread and no stray "Pictures 13–12" heading. Test in Task 3.
2. **Square photos** count as wide (a block of six squares splits 2 + 4). Test in Task 3.
3. **Photos without dates or photographers:** the section line drops the years, the credit line disappears, captions fall back as the Captions rule says. Tests in Task 3.
4. **A front page without hero photo and without posts:** no empty lead, no empty "In this edition" or journal boxes, no headline without text. Test in Task 5.
5. **A title that already ends in punctuation** ("Hamburg?"): the caption doesn't add a second full stop. Test in Task 2.

---

## File Structure

```
src/rendering.ts                       renderGalleryPage passes `galleries` (listed, in order)
test/rendering-gallery.test.ts         new: the core addition
themes/newspaper/
  manifest.yaml                        name newspaper, description, version 1.0.0, author Obscura
  README.md                            look, editions, spreads rule, tokens, fonts, screenshot
  templates/
    base.html                          head, header bar, edition toggle, footer, scripts
    partials/caption.html              macro caption(photo): the Captions rule as text
    partials/spreads.html              macro spreads(items, gallery): picture spreads + captions blocks
    partials/social-icons.html         copied from editorial
    homepage.html gallery-index.html gallery.html photo.html blog-index.html
    blog-post.html page.html tag-index.html tag.html location-index.html
    location.html 404.html feed.xml sitemap.xml
  assets/css/style.css                 tokens, base, components, ranges
  assets/css/fonts.css                 @font-face, relative URLs
  assets/css/lightbox.css              from editorial, restyled to the palette
  assets/js/lightbox.js                editorial's, unchanged
  assets/js/site.js                    edition toggle + menu button (no layout logic)
  assets/fonts/                        fraunces-roman.woff2, fraunces-italic.woff2,
                                       jetbrains-mono-400.woff2, jetbrains-mono-600.woff2,
                                       OFL-Fraunces.txt, OFL-JetBrainsMono.txt, README.md
  assets/images/favicon.svg
  tests/newspaper.test.ts              theme-specific behaviour
docs/theming.md, docs/content-model.md, docs/assets/newspaper-01.jpg, CHANGELOG.md
```

`feed.xml` and `sitemap.xml` are copied from editorial unchanged (they have no look).

## Shared test helpers (in `themes/newspaper/tests/newspaper.test.ts`)

Used by Tasks 2–7; written in Task 2.

```ts
/** Build the fixture with Newspaper; remembers the work dir for cleanup. */
async function buildNp(options?: FixtureBuildOptions): Promise<FixtureBuild>;

interface TestPhoto {
  readonly w: number;
  readonly h: number;
  readonly title?: string;
  readonly location?: string;
  readonly date?: string;          // YYYY-MM-DD
  readonly photographer?: string;
}

/**
 * Add a listed gallery `slug` with one generated JPEG per entry (sharp,
 * solid colour, the given size), named p01.jpg, p02.jpg, …, each with a
 * sidecar YAML holding only the fields given (title, location, date,
 * photographer). Appends the gallery to galleries.yaml (title
 * `Gallery <slug>`, listed, plus `layout` if given).
 */
async function addGallery(
  workDir: string,
  slug: string,
  photos: readonly TestPhoto[],
  layout?: 'grid' | 'masonry',
): Promise<void>;

const W = { w: 600, h: 400 } as const;   // wide
const U = { w: 400, h: 600 } as const;   // upright
const SQ = { w: 500, h: 500 } as const;  // square
```

One site with all spread galleries is built once in a `beforeAll` and shared, to keep the suite fast.

---

### Task 1: Core addition: `galleries` on gallery pages

**Files:**
- Modify: `src/rendering.ts` (`renderGalleryPage`, its call in `renderAll`)
- Create: `test/rendering-gallery.test.ts`
- Modify: `docs/theming.md` (Page-Specific Variables)

**Interfaces:**
- Produces: `renderGalleryPage(engine: RenderingEngine, gallery: Gallery, galleries: readonly Gallery[], distDir: string): Promise<void>`; the template context gains `galleries`: the listed galleries of the argument, in their order.

- [ ] **Step 1: Set the ticket in progress**

`beans update obscura-uor3 -s in-progress`

- [ ] **Step 2: Write the failing test** in `test/rendering-gallery.test.ts`, styled like `test/rendering-homepage.test.ts` (same `config`, a temp templates dir whose `gallery.html` is `{{ gallery.slug }}|{% for g in galleries %}{{ g.slug }},{% endfor %}`):

```ts
it('passes the listed galleries to a gallery page, in config order', async () => {
  const galleries = [gallery('b', true), gallery('hidden', false), gallery('a', true)];
  const html = await renderGallery(galleries[0], galleries);
  expect(html).toBe('b|b,a,');
});
```

- [ ] **Step 3: Run it**

Run: `npx vitest run test/rendering-gallery.test.ts`
Expected: FAIL (TypeScript error or `galleries` empty: `'b|'`).

- [ ] **Step 4: Implement** the new signature; `renderAll` passes its `galleries`. Filter with `g.listed` like `renderGalleryIndex`.

- [ ] **Step 5: Run it and the whole suite**

Run: `npx vitest run test/rendering-gallery.test.ts && npm test`
Expected: PASS; full suite green (577 + 1).

- [ ] **Step 6: Document** in `docs/theming.md` under Page-Specific Variables: "`gallery.html` also gets `galleries`, the listed galleries in their order (the same list as the gallery index), e.g. for links to the previous and next gallery. Newspaper uses it; a theme can ignore it."

- [ ] **Step 7: Checkpoint** — `npm run typecheck && npm run lint && npm run format:check`; leave uncommitted.

---

### Task 2: Theme skeleton: every template, the frame, fonts, editions

Every required template exists in a plain but correct form, so the shared contract and the round trip pass from here on; later tasks give each page its look.

**Files:**
- Create: everything under `themes/newspaper/` in the File Structure except the full page designs (pages are minimal: correct hooks, base layout).
- Create: `themes/newspaper/tests/newspaper.test.ts` with the shared helpers.

**Interfaces:**
- Produces: `partials/caption.html` macro `caption(photo)` → the caption text; CSS tokens `--np-paper`, `--np-paper-2`, `--np-ink`, `--np-dim`, `--np-rule`, `--np-red`, `--np-standfirst`; font stacks `--np-serif` (Fraunces) and `--np-mono` (JetBrains Mono); body classes and the header/footer markup below.

- [ ] **Step 1: Fonts** (scratchpad, not repo): a venv with `fonttools brotli`; download from the google/fonts repository `ofl/fraunces/Fraunces[SOFT,WONK,opsz,wght].ttf`, `Fraunces-Italic[SOFT,WONK,opsz,wght].ttf`, `ofl/jetbrainsmono/JetBrainsMono[wght].ttf` and both `OFL.txt`. Pin `SOFT=0 WONK=0` with `fonttools varLib.instancer` (keep `opsz` and `wght` variable); instance JetBrains Mono at `wght=400` and `wght=600`; subset all with the range in Global Constraints, `--flavor=woff2 --layout-features='*'`. Write `assets/fonts/README.md` in the format of Kiezkicker's (file, family, licence, changes, the exact commands).

- [ ] **Step 2: Write the failing tests** (the contract already fails: the folder has no manifest yet, so first create `manifest.yaml` only, then run):

```ts
it('loads as a built-in theme', async () => {
  const theme = await loadTheme([THEMES_DIR], 'newspaper');
  expect(theme.manifest.name).toBe('newspaper');
});

it('bundles its fonts with relative URLs', async () => {
  const css = await readFile(resolve(site.distDir, 'assets/theme/css/fonts.css'), 'utf-8');
  const urls = [...css.matchAll(/url\('([^']+)'\)/gu)].map((m) => m[1]);
  expect(urls.length).toBe(4);
  for (const u of urls) {
    expect(u).toMatch(/^\.\.\/fonts\/.+\.woff2$/u);
    expect(existsSync(resolve(site.distDir, 'assets/theme/css', u))).toBe(true);
  }
});

it('offers the Late Edition: a toggle and the stored choice applied before paint', async () => {
  const $ = await page(site, 'index.html');
  expect($('button.theme-toggle').length).toBe(1);
  expect($('head script').text()).toContain("localStorage.getItem('theme')");
});

it('keeps text readable on its paper in both editions (WCAG AA)', async () => {
  // Parse the --np-* tokens of :root and of [data-theme="dark"] from the
  // built style.css; ink, dim, red and standfirst on paper and on paper-2
  // each reach a contrast ratio of at least 4.5.
});

describe('captions', () => {
  // Built from a gallery `captions` with one photo per case.
  it.each([
    [{ title: 'Harbour', location: 'Montreal', date: '2024-08-24' }, 'Harbour. Montreal, 24 August 2024.'],
    [{ location: 'Montreal', date: '2024-08-24' }, 'Montreal, 24 August 2024.'],
    [{ location: 'Montreal' }, 'Montreal.'],
    [{ date: '2024-08-24' }, '24 August 2024.'],
    [{}, 'Untitled.'],
    [{ title: 'Hamburg?' }, 'Hamburg?'],
    [{ title: 'Hamburg?', location: 'Altona' }, 'Hamburg? Altona.'],
  ])('%o reads "%s"', …);   // checks the li text in the gallery's captions block (Task 3)
});
```

The caption tests read the captions block, so they go red here and green in Task 3; write them now.

- [ ] **Step 3: Run them**

Run: `npx vitest run themes/newspaper test/theme-contract.test.ts test/recover/roundtrip.test.ts`
Expected: FAIL for newspaper (missing templates, fonts, toggle).

- [ ] **Step 4: Implement the skeleton.**
  - `manifest.yaml`: `name: newspaper`, `description: "A classical broadsheet: newsprint, press ink, double rules and picture spreads"`, `version: "1.0.0"`, `author: Obscura`.
  - `base.html`: structure of editorial's `base.html` (generator meta with `data-theme`, viewport, `lang="{{ site.language }}"`, favicon, feed link, `fonts.css`, `style.css`, photoswipe css, `lightbox.css`, the before-paint script reading `localStorage.getItem('theme')`). Header bar: `header.np-bar` with `.site-title a` (text exactly `site.title`), `nav.site-nav#site-nav` with direct `a` children from `nav_items` (`aria-current` as editorial), `button.nav-toggle` (aria-controls `site-nav`), `button.theme-toggle` (label "Late Edition"). Below the header on inner pages: `{% block section_line %}`, filled by each page as `.np-section-line` (breadcrumb left, page facts right, mono, between rules); empty on the front page. Footer: `footer` with `.site-credit`, `.social-links` (partial copied from editorial), generator line. Scripts: `lightbox.js` (defer) and `site.js`.
  - `site.js`: the toggle sets `data-theme` on `<html>` to `dark`/`light` and stores it under `theme` (same key and values as editorial); the menu button toggles `aria-expanded` and a class on the nav. No other logic.
  - `style.css`: tokens (spec palette; light on `:root`, Late Edition on `[data-theme="dark"]` and on `:root:not([data-theme="light"])` inside `@media (prefers-color-scheme: dark)`, following editorial's pattern), base type (Fraunces body ~350–400 weight, small optical size via `font-optical-sizing: auto`), `body { overflow-wrap: break-word }`, `h1,h2,h3 { hyphens: auto; hyphenate-limit-chars: 12 5 5 }`, header bar, double rules, kicker, footer. Adjust red/dim slightly if the contrast test fails.
  - `partials/caption.html`: macro `caption(photo)`; place and date joined with ", ", date via `datereadable`; a title gets "." appended unless it ends in `.`, `!`, `?` or `…`; the parts joined by a space; neither → "Untitled.".
  - Every other required template: extends `base.html`, renders its data plainly with the spec's recovery hooks (gallery: `h1` title, `.page-subtitle`, `.gallery-content`; photo: `h1.photo-detail__title` for titled photos, `.photo-detail__caption`, `.photo-detail__image img`, picture-desk rows with `.photo-meta__label`/`.photo-meta__value` and the labels Photographer, Date (`time[datetime]`), Camera, Lens, Settings, Location (link), License, Tags (`a.tag`), filtered by `photo_display_fields` as editorial does; post: `article h1`, `article time[datetime]`, `.post-body`, `.post-list__tags .tag`; page: `main h1`, `.page-body`; homepage: `img.hero__image`, `section.homepage-intro`). Galleries and photo lists use `a.gallery-item` with editorial's `data-pswp-*` attributes inside `.gallery-grid[data-lightbox-fields]`.
  - `lightbox.js`, `lightbox.css`, `feed.xml`, `sitemap.xml`, `partials/social-icons.html`: copied from editorial; recolour `lightbox.css` with the tokens.
  - `favicon.svg`: a small black-letter-free "N" on newsprint with a red rule (builder's design).
  - `README.md`: a first version (what the theme is, how to switch to it); completed in Task 8.

- [ ] **Step 5: Run them**

Run: `npx vitest run themes/newspaper test/theme-contract.test.ts test/recover/roundtrip.test.ts`
Expected: PASS except the caption tests (they need Task 3's captions block).

- [ ] **Step 6: Checkpoint** — all checks except those caption tests green (`npm test` lists only them as failing); leave uncommitted.

---

### Task 3: Gallery page: picture spreads

**Files:**
- Create: `themes/newspaper/templates/partials/spreads.html`
- Modify: `themes/newspaper/templates/gallery.html`, `assets/css/style.css`
- Test: `themes/newspaper/tests/newspaper.test.ts`

**Interfaces:**
- Consumes: `caption(photo)` (Task 2); `galleries` on gallery pages (Task 1).
- Produces: macro `spreads(items, gallery)` in `partials/spreads.html`. `items` is either a list of `Photo` (gallery pages; `gallery` given) or of `{ photo, gallery }` (tag and place pages; `gallery` omitted). Markup, which tests and Task 7 rely on:
  - wrapper `div.gallery-grid.np-spreads[data-lightbox-fields]`
  - per block of six: `section.np-spread`; from the second on, a `.np-spread__head` reading `Pictures 7–12` (en dash; `Picture 13` for a single photo) plus `<gallery title>, continued` when `gallery` is given
  - one or two `div.np-spread__row`; the first of two also has `np-spread__row--lead`
  - per photo: `a.gallery-item.np-pic` (with the `data-pswp-*` attributes) carrying `style="--np-r: <width/height, 4 decimals>"`, containing `span.np-pic__no` (the running number) and the `img`
  - per block: `ol.np-captions[start=<first number>]`, one `li` per photo with `caption(photo)`

- [ ] **Step 1: Write the failing tests.** One site in `beforeAll` with galleries: `six-wide` (6×W), `mixed` (U, U, W, W, W, W), `squares` (6×SQ), `seven` (7×W), `five` (5×W), `one` (1×U), `twelve` (12×W), `grid` (6×W, `layout: grid`), `captions` (Task 2's cases), `dated` (photos dated 2023-05-01, 2026-01-02, none; photographers "A. Weber", "A. Weber", none), `undated` (2×W, nothing else).

```ts
const rows = ($: CheerioAPI, i: number) =>
  $('.np-spread').eq(i).find('.np-spread__row').map((_, r) => $(r).find('a.gallery-item').length).get();

it('splits a block 2 + 4 unless two of its first three photos are upright', async () => {
  expect(rows(await page(site, 'photography/six-wide/index.html'), 0)).toEqual([2, 4]);
  expect(rows(await page(site, 'photography/mixed/index.html'), 0)).toEqual([3, 3]);
});
it('counts a square photo as wide', async () => {
  expect(rows(await page(site, 'photography/squares/index.html'), 0)).toEqual([2, 4]);
});
it('ends with a short block: 1–3 photos one row, 4–5 two plus the rest', async () => {
  const seven = await page(site, 'photography/seven/index.html');
  expect(seven('.np-spread').length).toBe(2);
  expect(rows(seven, 1)).toEqual([1]);
  expect(rows(await page(site, 'photography/five/index.html'), 0)).toEqual([2, 3]);
  expect(rows(await page(site, 'photography/one/index.html'), 0)).toEqual([1]);
});
it('makes no empty spread when the count is a multiple of six', async () => {
  const $ = await page(site, 'photography/twelve/index.html');
  expect($('.np-spread').length).toBe(2);
  expect($('.np-spread__head').first().text()).toContain('Pictures 7–12');
});
it('numbers photos 1 … n across spreads, in the photos and the captions', async () => {
  const $ = await page(site, 'photography/seven/index.html');
  expect($('.np-pic__no').map((_, e) => $(e).text().trim()).get()).toEqual(['1','2','3','4','5','6','7']);
  expect($('ol.np-captions').eq(1).attr('start')).toBe('7');
});
it('gives each photo its aspect ratio as flex share', async () => {
  const $ = await page(site, 'photography/mixed/index.html');
  const r = $('a.np-pic').map((_, e) => Number(/--np-r:\s*([\d.]+)/u.exec($(e).attr('style') ?? '')?.[1])).get();
  expect(r[0]).toBeCloseTo(400 / 600, 2);
  expect(r[2]).toBeCloseTo(600 / 400, 2);
});
it('ignores the gallery layout setting', async () => {
  const a = await page(site, 'photography/six-wide/index.html');
  const b = await page(site, 'photography/grid/index.html');
  expect(b('.layout-toggle').length).toBe(0);
  expect(b('.np-spread__row').length).toBe(a('.np-spread__row').length);
});
it('shows count and years in the section line', async () => {
  expect((await page(site, 'photography/dated/index.html'))('.np-section-line').text()).toMatch(/3 photos · 2023–2026/u);
  expect((await page(site, 'photography/one/index.html'))('.np-section-line').text()).toMatch(/1 photo\b/u);
  expect((await page(site, 'photography/undated/index.html'))('.np-section-line').text()).not.toMatch(/\d{4}/u);
});
it('credits the distinct photographers once, or not at all', async () => {
  expect((await page(site, 'photography/dated/index.html'))('.np-credit').text().trim()).toBe('Photos: A. Weber');
  expect((await page(site, 'photography/undated/index.html'))('.np-credit').length).toBe(0);
});
it('numbers listed galleries as pages and links their neighbours', async () => {
  // order in galleries.yaml: test-gallery (page 1), then the added galleries
  const $ = await page(site, 'photography/six-wide/index.html');
  expect($('.np-section-line').text()).toContain('Page 2');
  expect($('a[rel=prev]').text()).toContain('Page 1: Test Gallery');
  expect($('a[rel=next]').text()).toContain('Continued on page 3');
  const first = await page(site, 'photography/test-gallery/index.html');
  expect(first('a[rel=prev]').length).toBe(0);
});
```

Plus a check that the last listed gallery has no `a[rel=next]`.

- [ ] **Step 2: Run them**

Run: `npx vitest run themes/newspaper`
Expected: FAIL (no `.np-spread`).

- [ ] **Step 3: Implement `spreads(items, gallery)`.** The non-obvious parts:
  - Orientation from `(p.variants | bestvariant(800))`: upright when `height > width`; a photo without variants counts as wide with ratio 1.5.
  - The split of a block `b` (from `items | batch(6)`): `b.length == 6` → count upright among `b[0..2]` with an inline sum (`(1 if … else 0) + …`), ≥ 2 → lead row 3; else lead row 2. `b.length` 4–5 → lead row 2. `b.length` ≤ 3 → one row.
  - Running number: `outer_loop.index0 * 6 + loop.index`.
  - Nunjucks `set` inside a `for` does not leave the loop: collect years and photographers by mutating an array declared outside (`{% set years = [] %}` … `{% if years.push(y) %}{% endif %}`), then `years | sort | first`/`last`; skip a photographer already `in` the list.

- [ ] **Step 4: Implement `gallery.html`:** section line `.np-section-line` (left "Galleries › <title>", right "Page N · <n> photo(s) · <years>", each part left out when unknown; N is the 1-based position of `gallery.slug` in `galleries`), kicker "The picture page", `h1`, `.page-subtitle` (description), `.gallery-content` (index.md), `spreads(gallery.photos, gallery)`, `.np-credit`, `nav.np-continued` with `a[rel=prev]` "← Page N: <title>" and `a[rel=next]` "Continued on page N: <title> →", and a link to all galleries.

- [ ] **Step 5: CSS for spreads** (requirements from the spec's "Spreads at every width"): a row is `display: flex; flex-wrap: wrap`; each `.np-pic` has `flex: var(--np-r) 1 calc(var(--np-r) * var(--np-line))` and `aspect-ratio: var(--np-r)`, so photos in a line share one height and stay whole; `--np-line` about 7rem on S, 9rem above (minimum line height before wrapping); a lone photo in a line is capped with `max-width: calc(var(--np-r) * var(--np-cap))`, `--np-cap: min(85vh, …)`, and centred; on S (container query on `.np-spreads`, below 30em) small rows become a 2-column grid of squares with `object-fit: cover; object-position: 50% 30%`. Captions block: `columns: 16em` (one to three columns by width). Numbers: boxed mono in the top-left corner.

- [ ] **Step 6: Run them**

Run: `npx vitest run themes/newspaper`
Expected: PASS, including Task 2's caption tests.

- [ ] **Step 7: Look at it** — build the scratchpad copy of `site/` with `theme: newspaper` and a long-content copy; screenshot a gallery at 320, 768 and 1280px in both editions; compare with mock round 4 (variant B). Fix what looks wrong before moving on.

- [ ] **Step 8: Checkpoint** — all checks green; leave uncommitted.

---

### Task 4: Photo page

**Files:** Modify `templates/photo.html`, `assets/css/style.css`; Test `tests/newspaper.test.ts`.

**Interfaces:** Consumes `caption(photo)` only for the untitled headline's text source (place and date, without the full stop).

- [ ] **Step 1: Write the failing tests**

```ts
it('uses the title as headline, with the recovery class', async () => {
  const $ = await page(site, 'photography/captions/p01/index.html');   // titled "Harbour"
  expect($('h1.photo-detail__title').text().trim()).toBe('Harbour');
});
it('heads an untitled photo with place and date, without the title class', async () => {
  const $ = await page(site, 'photography/captions/p02/index.html');   // Montreal, 2024-08-24
  expect($('.photo-detail__title').length).toBe(0);
  expect($('h1').first().text().trim()).toBe('Montreal, 24 August 2024');
});
it('calls the metadata table the Picture desk', async () => {
  const $ = await page(site, 'photography/test-gallery/test-photo/index.html');
  expect($('.np-desk__head').text()).toContain('Picture desk');
});
```

Untitled with neither place nor date: headline "Untitled" (no class); add it to the test with `captions/p05`.

- [ ] **Step 2: Run** `npx vitest run themes/newspaper` — Expected: FAIL.
- [ ] **Step 3: Implement** the spec's photo page: the whole photo as large as the screen allows (`max-height: 85vh`, `object-fit: contain`, never cropped), headline rule above, description as one italic `.photo-detail__caption`, credit line, tags as boxed labels, "Picture desk" table (`.np-desk`, inverted ink header `.np-desk__head`) with the existing meta rows, back links to the gallery and to `back_links` posts. XL: desk beside the caption; below: stacked.
- [ ] **Step 4: Run** `npx vitest run themes/newspaper test/theme-contract.test.ts` — Expected: PASS.
- [ ] **Step 5: Checkpoint** — screenshots 320/768/1280 both editions; all checks green; uncommitted.

---

### Task 5: Front page

**Files:** Modify `templates/homepage.html`, `assets/css/style.css`; Test `tests/newspaper.test.ts`.

- [ ] **Step 1: Write the failing tests**

```ts
it('prints the masthead with issue number and both edition labels', async () => {
  const $ = await page(site, 'index.html');
  expect($('.np-masthead').text()).toContain('Test Site');
  expect($('.np-dateline').text()).toMatch(/No\. \d{2}\/\d{4}/u);
  expect($('.np-dateline').text()).toContain('Photography Edition');
  expect($('.np-dateline').text()).toContain('Late Edition');
});
it('leads with the hero photo, linked to its page', async () => {
  const $ = await page(site, 'index.html');
  expect($('.np-lead a img.hero__image').length).toBe(1);
});
it('lists the listed galleries with photo counts in "In this edition"', async () => {
  const $ = await page(site, 'index.html');
  expect($('.np-contents li').first().text()).toMatch(/Test Gallery.*1 photo/su);
});
it('prints no empty boxes without photos and without posts', async () => {
  // prepare: delete all photos and the post
  const bare = await buildNp({ prepare: removePhotosAndPosts });
  const $ = await page(bare, 'index.html');
  expect($('.np-lead, .np-journal-teaser, .np-latest').length).toBe(0);
  expect($('h1, h2, h3').filter((_, e) => $(e).text().trim() === '').length).toBe(0);
});
```

`removePhotosAndPosts(workDir)`: removes the jpg/yaml files under `site/content/photos/*` and `site/content/posts/*`. If the core refuses such a site, keep the photos of `post-assets` only (unlisted) and note the ruling.

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** per the spec's "Front page": masthead (title scaled with `clamp()`; two lines allowed on S), dateline between double rules (`No. {{ build_month }}`, build date, `.np-dateline__day` "Photography Edition" and `.np-dateline__late` "Late Edition", one shown per edition by CSS), lead (`hero.photo` as `img.hero__image`, headline title → place → none, site subtitle as standfirst, caption line), side column `.np-contents` ("In this edition") and `.np-journal-teaser` (newest post, summary with drop cap, "Continue reading"), `.np-latest` (`recent_photos`, upright boxes, `object-position: 50% 30%`, caption line under each, no numbers; lightbox markup), `section.homepage-intro` editor's note when `homepage_content`. Ranges per the spec's element table (container query on the side column).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Checkpoint** — screenshots; all checks green; uncommitted.

---

### Task 6: Journal and post

**Files:** Modify `templates/blog-index.html`, `templates/blog-post.html`, `assets/css/style.css`; Test `tests/newspaper.test.ts`.

**Interfaces:** Produces macro `reading_time(post)` in `partials/reading-time.html`: `"<n> min read"`, n = `post.renderedContent | striptags | wordcount` / 200, rounded up, at least 1.

- [ ] **Step 1: Write the failing tests**

```ts
it('estimates reading time at 200 words a minute, rounded up', async () => {
  // prepare: add posts/long.md with 450 words and posts/empty.md with no body
  const $ = await page(site, 'blog/long/index.html');
  expect($('.np-reading-time').first().text().trim()).toBe('3 min read');
  expect((await page(site, 'blog/empty/index.html'))('.np-reading-time').first().text().trim()).toBe('1 min read');
});
it('leads the journal with the newest post and its first photo', async () => {
  const $ = await page(site, 'blog/index.html');
  expect($('.np-lead-story h2').text()).toContain(/* newest post title */);
  expect($('.np-lead-story img').length).toBe(1);   // when it has a photo
});
it('styles a blockquote at the very start of a post as epigraph', async () => {
  // prepare: posts/epigraph.md starting with "> Words."
  const $ = await page(site, 'blog/epigraph/index.html');
  expect($('.post-body > blockquote:first-child').length).toBe(1);   // the CSS hook
});
```

Make the newest post the one with a photo in this site (date it after the fixture post) and assert its title; add an older post without a photo and assert its teaser keeps the photo row (`.np-teaser__photo` present but empty).

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** per the spec: journal masthead "The Journal"; `.np-lead-story` (post_photos photo, summary as opening paragraph with drop cap, date, reading time); older posts as `.np-teaser` cards in `repeat(auto-fill, minmax(…))` with `grid-template-rows: subgrid` (kicker date, headline, 3:2 photo cropped `50% 30%`, summary, reading time); post page: red label, centred `article h1`, dateline with `time[datetime]`, side column (tags as `.post-list__tags .tag`, reading time, date), `.post-body` one justified hyphenated column with drop cap, the first blockquote as epigraph (`:first-child`), other blockquotes as pull quotes between hairlines, `div.photo-card` breaking out wider on XL.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Checkpoint** — screenshots incl. long German words in justified text; all checks green; uncommitted.

---

### Task 7: Gallery index, simple page, tags and places, 404

**Files:** Modify `templates/gallery-index.html`, `page.html`, `tag-index.html`, `location-index.html`, `tag.html`, `location.html`, `404.html`, `assets/css/style.css`; Test `tests/newspaper.test.ts`.

**Interfaces:** Consumes `spreads(items)` (Task 3) with `{photo, gallery}` items.

- [ ] **Step 1: Write the failing tests**

```ts
it('shows tag and place pages as picture spreads', async () => {
  const $ = await page(site, 'tags/test/index.html');
  expect($('.np-kicker').first().text().trim()).toBe('Tag');
  expect($('.np-spread a.gallery-item').length).toBeGreaterThan(0);
  const place = await page(site, `locations/${placeSlug}/index.html`);
  expect(place('.np-kicker').first().text().trim()).toBe('Place');
});
it('indexes tags alphabetically under letter headings with counts', async () => {
  const $ = await page(site, 'tags/index.html');
  expect($('.np-index__letter').first().text().trim()).toMatch(/^[A-Z#]$/u);
  expect($('.np-index__count').first().text().trim()).toMatch(/^\d+$/u);
});
it('prints the 404 as a correction', async () => {
  const $ = await page(site, '404.html');
  expect($('.np-kicker').text()).toContain('Correction');
  expect($('h1').text()).toContain('This page does not exist');
  expect($('a[href$="/"]').length).toBeGreaterThan(0);
});
```

Find `placeSlug` from the built `locations/index.html` (first entry's link) rather than hard-coding the slug.

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** per the spec: gallery index ("Galleries" masthead, intro from `gallery_index_content`, articles with 3:2 cover cropped `50% 30%`, headline, standfirst, "N photos", auto-fill columns with subgrid rows); simple page (lead paragraph large italic, first photo beside it as portrait when present, rest in `columns: <min width>` from about 900px, headings `column-span: all`, blockquotes as pull quotes); indexes (letter headings `.np-index__letter`, entries with leader dots and `.np-index__count`, columns by min width); tag/place pages (kicker, headline, `spreads(tag_page.photos)`); 404 (kicker "Correction", headline, the spec's line, link home).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Checkpoint** — all checks green; uncommitted.

---

### Task 8: Every width, docs, screenshot

**Files:** Modify `assets/css/style.css` (fixes found), `themes/newspaper/README.md`, `docs/theming.md`, `docs/content-model.md`, `CHANGELOG.md`; Create `docs/assets/newspaper-01.jpg`.

- [ ] **Step 1: Awkward content** (scratchpad only): a copy of the fixture plus the spec's awkward content (long site title, long German compounds in justified columns, long gallery titles, galleries of 1, 5, 7 photos, all-upright and all-wide galleries, a site without hero and posts), and the maintainer's real `site/` copied to the scratchpad with `theme: newspaper`.
- [ ] **Step 2: Screenshots** of every page type at 320, 375, 414, 600, 768, 900, 1024, 1180, 1280, 1440, 1920px and 844×390, both editions, with the scratchpad Playwright from the long-words work (`pw/lw-check.cjs` for overflow, `pw/shot.cjs` for pictures). Expected: `lw-check` reports every page fits at every width; no photo taller than about 85% of the screen; no single photo in a line larger than its row's others. Fix and repeat until it holds. Check the press red against red in the real photos; if it clashes, reduce red to numbers and kickers (spec: Palette).
- [ ] **Step 3: Docs.** `docs/theming.md`: a "Newspaper" section under the built-in themes (two lines, `theme: newspaper`, the screenshot, link to the README), the `galleries` variable (done in Task 1). `docs/content-model.md`: the `theme` row lists `newspaper`. Theme `README.md`: look, editions, the spread rule, the captions rule, tokens to override, fonts, phones. `CHANGELOG.md` Unreleased: the theme and the `galleries` variable. Screenshot `docs/assets/newspaper-01.jpg` of the front page, made like the other two (same size and crop as `editorial-01.jpg`).
- [ ] **Step 4: Proof page** for the maintainer: a private artifact with the screenshots from Step 2 side by side per page, linked in `obscura-uor3`.
- [ ] **Step 5: Ticket.** Tick `obscura-uor3`'s todos, add "Summary of Changes", status completed.
- [ ] **Step 6: Checkpoint** — `npm run typecheck && npm run lint && npm run format:check && npm test` green; `git status` shows only the theme, the core change, tests, docs and the beans; leave uncommitted and report.
