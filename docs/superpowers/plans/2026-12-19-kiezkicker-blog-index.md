# Kiezkicker Blog Contents Page and Section Headings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Kiezkicker blog overview becomes a fanzine contents page
(lead story plus a numbered list), and h2/h3 in posts and pages get a
label-maker and typewriter look.

**Architecture:**
- Core passes one extra, optional context key to `blog-index.html`:
  `post_photos`, which maps a post slug to its first referenced Photo,
  or null.
- Only Kiezkicker's template reads the key.
- Everything else is template and CSS inside `themes/kiezkicker/`.

**Tech Stack:** TypeScript ESM, Nunjucks, Vitest + cheerio, plain CSS.

**Spec:** `docs/superpowers/specs/2026-12-19-kiezkicker-blog-index-design.md`

## Global Constraints

- **No file under `themes/editorial/` changes.** The Editorial blog
  index renders exactly as before; check with `git diff --stat main --
  themes/editorial` → empty.
- Responsive from 320px up, no horizontal scroll, light and Flutlicht
  (dark), WCAG AA (≥4.5) for small text, using colour tokens only.
- No new front-matter fields. A missing post photo is never an error.
- Branch `feat/kiezkicker-theme`, bean ticket on every commit, and the
  checks `npm run typecheck && npm run lint && npm run format:check &&
  npm test` are green before each commit. Do not push.

## Review Focus

- **Editorial unaffected:** the Editorial blog index has no `<img>` in
  `.post-list`, even when posts reference photos (Task 1 test).
- **A post whose shortcode names a photo the index can't resolve:**
  `post_photos[slug]` is null and does not throw (Task 1 test).
- **Exactly one post:** only the lead story renders, with no `.kk-toc`
  and no "In this issue" heading (Task 2 test).
- **A lead post without photos:** no empty photo frame; the lead gets
  `kk-lead--text` (Task 2 test).
- **A long unbroken title or h2 on 320px:** it wraps
  (`overflow-wrap: anywhere`, `max-width: 100%`) and does not overflow
  (Task 2/3 CSS tests, plus the Playwright audit at 320px).

---

### Task 1: Core passes each post's first photo to the blog index

**Files:**
- Modify: `src/rendering.ts` (`renderBlogIndex` and its call in the
  site render at about line 608)
- Test: `test/rendering-blog-index.test.ts` (new)
- Test: `test/kiezkicker.test.ts` (Editorial guard, next to the theme
  tests; uses `buildFixtureWithTheme('editorial')`)

**Interfaces:**
- Produces:
  ```ts
  renderBlogIndex(engine, posts, galleries: readonly Gallery[], distDir)
  ```
  - The template context becomes `{ posts, post_photos }`.
  - `post_photos` has the type `Record<string, Photo | null>`, keyed by
    `post.slug`.
  - The value is the photo of `post.referencedPhotos[0]`, found via
    `buildPhotoIndex`, or null.

- [ ] **Step 1: Write the failing tests.**
  - In `rendering-blog-index.test.ts`, write a template
    `{% for p in posts %}{{ p.slug }}={{ post_photos[p.slug].slug if post_photos[p.slug] else 'none' }};{% endfor %}`.
    Use three posts:
    1. one referencing `g/a`, which exists → `one=g/a;`
    2. one with no references → `two=none;`
    3. one referencing `g/missing` → `three=none;`
  - In `kiezkicker.test.ts`, add the test `it('leaves the editorial blog
    index without photos')`.
    - Build the fixture with `editorial`. The fixture post
      `hello-world` references `test-photo`.
    - Assert that `$('.post-list img').length === 0`.
    - Assert that `$('.post-list__item').length === 1`.
- [ ] **Step 2:** Run `npx vitest run test/rendering-blog-index.test.ts`.
  Expected: FAIL (TS arity, or `none` for all). The editorial guard
  passes already: it is a regression pin.
- [ ] **Step 3:** Implement it. Build `photoIndex` once and map the posts.
- [ ] **Step 4:** Run the same test. Expected: PASS. Then run the full
  checks: green.
- [ ] **Step 5:** Commit:
  `feat(rendering): pass each post's first photo to the blog index [<bean>]`

### Task 2: Kiezkicker blog index as a contents page

**Files:**
- Modify: `themes/kiezkicker/templates/blog-index.html`
- Modify: `themes/kiezkicker/assets/css/style.css`: replace the
  Kiezkicker post-list overrides near `.post-list__tags .tag.kk-sticker`,
  and add a "Blog contents page" section.
- Test: `test/kiezkicker.test.ts`

**Interfaces:**
- **Consumes:** `post_photos` from Task 1.
- **Produces the markup.** The tests and CSS rely on these class names:
  - `.kk-lead` (`.kk-lead--text` when there is no photo)
  - `.kk-lead__photo > img` (width, height, `--kk-ratio` as in
    `thumb.html`)
  - `.kk-lead__kicker` (`.kk-label.kk-label--red` "Latest" plus `<time>`)
  - `h2.kk-lead__title > a`, `.kk-lead__summary`, `.post-list__tags`
  - `a.kk-lead__more` ("Read on →")
  - `h2.kk-toc-head > .kk-label` ("In this issue")
  - `ol.kk-toc > li.kk-toc__item`, holding:
    - `span.kk-toc__no[aria-hidden=true]`
    - `h3.kk-toc__title > a`
    - `p.kk-toc__summary`
    - `.kk-toc__meta` (`<time>` plus stickers)

- [ ] **Step 1: Write the failing tests** (fixture build with
  `prepare` adding posts):
  - `it('opens the blog with the newest post as lead story')`
    - Use 3 posts, the newest with a photo.
    - Expect one `.kk-lead` whose title is the newest post.
    - Expect `.kk-lead__photo img` to have width and height attributes.
    - Expect `.kk-lead__more` to have the post's href.
  - `it('lists the older posts as numbered contents')`
    - Expect 2 `.kk-toc__item`s in date order.
    - Expect `.kk-toc__no` text `02` and `01` (counting from the oldest
      = 1, zero-padded to 2 digits).
    - Expect `aria-hidden="true"`.
  - `it('shows only the lead story for a single post')`
    - Use the plain fixture.
    - Expect no `.kk-toc` and no `.kk-toc-head`.
  - `it('drops the photo frame when the lead post has no photo')`
    - Expect `.kk-lead--text` and no `.kk-lead__photo`.
  - `it('lays the lead story out in two columns only on wide screens')`
    - This is a CSS scan.
    - `last('.kk-lead')` has `display: grid` with no
      `grid-template-columns`.
    - Inside `@media (min-width: 48em)`, `.kk-lead` has
      `grid-template-columns`.
    - `.kk-lead--text` stays single column.
    - The titles have `overflow-wrap: anywhere`.
- [ ] **Step 2:** Run `npx vitest run test/kiezkicker.test.ts -t
  "lead story|numbered contents|single post|photo frame|two columns"`.
  Expected: FAIL.
- [ ] **Step 3: Implement the template and CSS** from mock A
  (`$S/mocks/gen.py`, `A_CSS`), renaming `mk-` to `kk-`.
  - The number is `n = posts.length - loop.index + 1`, zero-padded as
    `{{ ('0' ~ n) if n < 10 else n }}`.
  - The `.kk-toc` border colour uses `var(--kk-rule)` or the existing
    border token, not a hex value.
  - Hover and focus-visible both grow the red title underline.
- [ ] **Step 4:** Run the tests: PASS. Run the full checks: green. Then
  run the Playwright audit (`audit.cjs`) on the demo `/blog/` at 320,
  390, 768, 1280 and 1600, light and dark, and look at the screenshots
  at 390 and 1280. Expected: "no issues".
- [ ] **Step 5:** Commit:
  `feat(theme): kiezkicker blog index as a fanzine contents page [<bean>]`

### Task 3: Section headings in posts and pages

**Files:**
- Modify: `themes/kiezkicker/assets/css/style.css` (the
  `.post-body h2 … .page-body h3` rule in the "Blog and simple pages"
  section)
- Test: `test/kiezkicker.test.ts`

- [ ] **Step 1: Write the failing test** `it('sets section headings as
  label tape and typewriter lines')`. It scans the CSS:
  - `.post-body h2, .page-body h2`:
    - `font-family: var(--kk-font-body)`, `text-transform: uppercase`,
      `letter-spacing: 0.18em`;
    - `background: var(--kk-ink)`, `color: var(--kk-paper)`;
    - `clip-path: polygon(`, `display: inline-block`,
      `max-width: 100%`, `overflow-wrap: anywhere`.
  - `.post-body h3, .page-body h3`:
    - `font-family: var(--kk-font-type)`, `text-transform: none`;
    - the `::before` has `content: '▸` and `color:
      var(--kk-red-text)`.
  - Flutlicht: ink on paper is already covered by the AA test. Add the
    pair paper-on-ink to it.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement it with the values from the mock
  (`.mk-h2-tape`, `.mk-h3-arrow`). h2 keeps `margin-top:
  var(--space-2xl)`.
- [ ] **Step 4:** Run the tests: PASS. Run the full checks: green. Then
  look at the demo `/about/` and `/blog/welcome/` at 320 and 1280, light
  and dark.
- [ ] **Step 5: Docs and commit.**
  - Add a bullet on the contents-page blog and the headings to
    `docs/theming.md` (Kiezkicker).
  - Extend the Kiezkicker entry in `CHANGELOG.md`.
  - Mark the bean completed with a Summary of Changes.
  - Commit:
    `feat(theme): kiezkicker section headings as label tape [<bean>]`

### Final check

- `git diff --stat main -- themes/editorial` is empty.
- The full checks are green.
- Stop the demo server.
