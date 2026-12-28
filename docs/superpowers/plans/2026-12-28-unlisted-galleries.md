# Unlisted Galleries Stay Out of Tag Pages, Location Pages and the Sitemap — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Photos of galleries with `listed: false` appear on no tag page, location page, overview or sitemap entry, while their photo pages are still built and show private-only tags and locations unlinked.

**Architecture:** The core filters: `build.ts` hands only listed galleries to the tag and location page builders and to the spelling-collision warnings, and `renderSitemap` hands only listed galleries to the template. Tag and location grouping moves into one shared helper. Themes link a photo's tag or location only when its slug is in `tag_page_slugs` / `location_page_slugs`; recovery reads linked and unlinked values.

**Tech Stack:** TypeScript (strict, ESM), Nunjucks templates, cheerio (recovery), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-27-unlisted-galleries-design.md` (approved 2026-12-28). Ticket: obscura-1ccc.

## Global Constraints

- `listed: false` = only reachable by a direct link or from a post or page. Unlisted is not private; photo pages of unlisted galleries are still built.
- No `noindex` on unlisted photo pages.
- Tag and location names stay lowercase for display (first spelling seen, lowercased).
- No new index types (camera, date, …).
- A configured `hero_image` that points at an unlisted photo keeps working.
- Muted styles: at least 4.5:1 contrast, no hover effect, normal cursor; class `tag tag--no-page` on a `<span>`.
- An unlinked location is plain text in the same `.photo-meta__value` span.
- Themes must stay responsive (320px+), no hover dependency.
- No commits while executing: the maintainer commits. Leave all changes uncommitted; every commit step below is replaced by a ledger line.

## Review Focus

1. A tag used by a listed **and** an unlisted photo: its page exists and lists only the listed photo; the overview's count excludes the unlisted one (test in Task 2).
2. An unlisted photo whose tag differs from a listed photo's only in case (`Test` vs `test`): the link check goes by slug, so it still links (test in Task 3).
3. Incremental rebuild after setting a gallery to unlisted: the private tag and location pages from the previous build are gone (test in Task 2, same workdir built three times).
4. Every gallery unlisted: tag and location overviews render empty, the build doesn't fail (test in Task 2).
5. Kiezkicker's card layout rules are scoped to `a.tag.kk-sticker`; an unlinked sticker in a card must get the same wrapping rules (test in Task 3).

---

### Task 1: One grouping helper and one date sort

**Files:**
- Create: `src/photo-groups.ts`
- Modify: `src/tags.ts`, `src/locations.ts`, `src/rendering.ts:318-327` (recent shots sort)
- Test: `test/photo-groups.test.ts`, `test/tags.test.ts`

**Interfaces:**
- Produces:
  - `export interface PhotoInGallery { readonly photo: Photo; readonly gallery: Gallery }`
  - `export function byDateDesc(a: PhotoInGallery, b: PhotoInGallery): number`: metadata date, then EXIF date, then `new Date(0)`; newer first.
  - `export interface PhotoGroup { readonly name: string; readonly slug: string; readonly photos: readonly PhotoInGallery[] }`
  - `export function groupPhotos(galleries: readonly Gallery[], keysOf: (photo: Photo) => readonly string[], slugify: (key: string) => string): readonly PhotoGroup[]`: groups by `slugify(key)`; each slug at most once per photo; `name` = first spelling seen, lowercased; photos sorted with `byDateDesc`; groups sorted by `name.localeCompare`. Empty keys are skipped.
  - `buildTagPages` and `buildLocationPages` keep their signatures and return types (`TagPage` = `{ tag, slug, photos }`, `LocationPage` = `{ location, slug, photos }`).

- [ ] **Step 1: Write the failing tests**

`test/photo-groups.test.ts`:
- `byDateDesc` sorts by metadata date, falls back to EXIF date, then puts undated photos last.
- `groupPhotos` groups `Berlin` and `berlin` on one slug, named `berlin` (first spelling, lowercased).
- `groupPhotos` lists a photo once when its keys contain `Berlin` and `berlin`.
- `groupPhotos` skips empty keys (`''`).
- Groups come out sorted by name.

`test/tags.test.ts`, new test `lists a photo once when it has the same tag in two spellings`: a photo with tags `['Berlin', 'berlin']` → one page `berlin` with `photos.length === 1`.

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run test/photo-groups.test.ts test/tags.test.ts`
Expected: FAIL: `photo-groups.js` not found; the tags test gets 2 photos instead of 1.

- [ ] **Step 3: Implement `src/photo-groups.ts`; make `buildTagPages`, `buildLocationPages` thin wrappers; use `byDateDesc` in `renderHomepage`**

`buildTagPages(galleries)` = `groupPhotos(galleries, (p) => p.metadata.tags, slugifyTag)` mapped to `{ tag: name, slug, photos }`; `buildLocationPages` likewise with `(p) => [p.metadata.location]` and `slugifyLocation`.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run test/photo-groups.test.ts test/tags.test.ts test/locations.test.ts test/rendering-homepage.test.ts`
Expected: PASS.

- [ ] **Step 5: Ledger line (no commit)**

---

### Task 2: Listed galleries only in the core

**Files:**
- Modify: `src/build.ts:299-327` (tag pages, location pages, collision warnings), `src/rendering.ts` (`renderSitemap`, `renderAll` globals)
- Modify: `docs/content-model.md` (what `listed: false` does; unlisted isn't private)
- Test: `test/unlisted-galleries.test.ts` (new), `test/slugs-build.test.ts`

**Interfaces:**
- Consumes: `buildTagPages`, `buildLocationPages` (Task 1).
- Produces: template global `location_page_slugs: readonly string[]` (slugs of the built location pages), next to the existing `tag_page_slugs`. Task 3's templates use both.

- [ ] **Step 1: Write the failing tests**

`test/unlisted-galleries.test.ts`: copy `test/fixtures/site` with the editorial theme (pattern: `test/helpers/themes.ts` `buildFixtureWithTheme`). The fixture's `post-assets` gallery is already `listed: false`; its sidecar `post-asset-01.yaml` gets `location: Secret Place` and `tags: [test, private-client]`. The listed `test-photo` keeps tag `test`, location `Berlin, Germany`.

- `keeps unlisted photos off tag and location pages`:
  - `dist/tags/private-client/` and `dist/locations/secret-place/` don't exist.
  - `dist/tags/test/index.html` links to `test-photo` and not to `post-asset-01`.
  - `dist/tags/index.html` and `dist/locations/index.html` contain neither `private-client` nor `secret-place`.
- `still builds the photo page of an unlisted photo`: `dist/photography/post-assets/post-asset-01/index.html` exists.
- `leaves unlisted photos out of the sitemap`: `sitemap.xml` has no `post-asset-01`, no `/tags/private-client/`, no `/locations/secret-place/`; it still has `test-photo`.
- `brings them back when the gallery is listed, and removes them again`: in the **same workdir**, set `listed: true` for `post-assets` and build → `dist/tags/private-client/index.html` exists and the sitemap has `post-asset-01`; set it back to `listed: false` and build → both gone again.
- `builds with every gallery unlisted`: both galleries `listed: false` → the build succeeds and `dist/tags/index.html` exists.

`test/slugs-build.test.ts`, new test `does not warn about spellings that only unlisted photos use`: a listed photo with tag `Berlin`, an unlisted photo with tag `berlin` → no `Tags "…" have the same URL` message in `result.messages`.

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run test/unlisted-galleries.test.ts test/slugs-build.test.ts`
Expected: FAIL: the private tag page exists, the sitemap lists `post-asset-01`, the collision warning appears.

- [ ] **Step 3: Implement**

- `build.ts`: compute `listedGalleries` (already exists further down at line ~351; move it up) and pass it to `buildTagPages`, `buildLocationPages`, and the photos that feed `findSlugCollisions`.
- `rendering.ts`: `renderSitemap` passes `galleries.filter((g) => g.listed)`; `renderAll` adds the `location_page_slugs` global (same pattern and comment as `tag_page_slugs`).
- `docs/content-model.md`: `listed: false` keeps a gallery's photos out of the gallery overview, homepage, tag pages, location pages and the sitemap; photo pages are still built and public; unlisted isn't private: what must not be public doesn't belong on the site.
- `beans update obscura-rzru --body-append` a note: a photo referenced into a listed gallery counts as listed (obscura-1ccc).

- [ ] **Step 4: Run the tests**

Run: `npx vitest run test/unlisted-galleries.test.ts test/slugs-build.test.ts test/tags.test.ts test/locations.test.ts`
Expected: PASS.

- [ ] **Step 5: Ledger line (no commit)**

---

### Task 3: Themes link only to pages that exist

**Files:**
- Modify: `themes/{editorial,newspaper,kiezkicker}/templates/photo.html` (tags and location rows), each theme's `assets/css/style.css`
- Modify: `docs/theming.md` (`location_page_slugs`; the link-only-when-the-page-exists pattern)
- Test: `test/theme-contract.test.ts`, `themes/kiezkicker/tests/kiezkicker.test.ts`, `themes/newspaper/tests/newspaper.test.ts`, `themes/editorial/tests/editorial.test.ts`

**Interfaces:**
- Consumes: globals `tag_page_slugs`, `location_page_slugs` (Task 2); filters `slugifytag`, `slugifylocation`.

- [ ] **Step 1: Write the failing tests**

`test/theme-contract.test.ts`: the main `site` build gets a `prepare` that sets `post-asset-01.yaml` to `location: Secret Place` and `tags: [Test, private-client]`. New test `shows tags and locations without a page unlinked`, on `photography/post-assets/post-asset-01/index.html`:
- the Tags row has `span.tag.tag--no-page` with text `private-client`, and no `a.tag` with that text;
- the Tags row has `a.tag` with text `Test` (same slug as the listed `test`);
- the Location row's value text is `Secret Place` and contains no `a`.
- The listed photo page (`photography/test-gallery/test-photo/index.html`) still links `Berlin, Germany` and `test`.

Each theme's own test file, new test `mutes a tag without a page`: the theme's stylesheet has a rule for `.tag--no-page` (Kiezkicker: `.kk-sticker.tag--no-page`) that sets a colour, and no `:hover` rule for it. Kiezkicker also: the card wrapping rule (now `.kk-card .photo-meta__tags a.tag.kk-sticker`) matches a `span.tag.kk-sticker` too, i.e. its selector is `.kk-card .photo-meta__tags .tag.kk-sticker`.

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run test/theme-contract.test.ts themes/`
Expected: FAIL: `private-client` is an `a.tag`, `Secret Place` is a link, the CSS rules are missing.

- [ ] **Step 3: Implement**

- Each `photo.html`: a tag links only when `(tag | slugifytag) in tag_page_slugs`, otherwise `<span class="tag tag--no-page">{{ tag }}</span>`. Kiezkicker's span keeps `kk-sticker` but no red/brown modifier. The location links only when `(photo.metadata.location | slugifylocation) in location_page_slugs`, otherwise the plain text inside the same value span.
- Styles:
  - Editorial: keep the `.tag` colour (`--color-text-tertiary`, the look of post tags) and add no hover; `.tag--no-page` only resets the cursor. See the ruling in the note below.
  - Newspaper: `.tag--no-page` text and border in `--np-dim` (contrast already tested in both colour schemes).
  - Kiezkicker: `.kk-sticker.tag--no-page`: `--kk-paper` background, `--kk-ink-dim` text and border, no drop shadow (a sticker that isn't stuck on). Widen the card rule at line ~2968 from `a.tag.kk-sticker` to `.tag.kk-sticker`.
- `docs/theming.md`: `location_page_slugs` next to `tag_page_slugs`; photo tags and locations follow the link-only-when-the-page-exists pattern, with the snippet.

**Note on Editorial (plan ruling):** the spec asks for 4.5:1 on muted styles. Editorial's tag colour `#8a857b` on `#f8f7f4` is about 3.4:1 already today, for every tag. Reusing it introduces no new colour; a darker grey would make unlinked tags stand out more than linked ones. The existing contrast is reported to the maintainer as a separate finding, not fixed here.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run test/theme-contract.test.ts themes/`
Expected: PASS.

- [ ] **Step 5: Ledger line (no commit)**

---

### Task 4: Recovery reads unlinked tags and locations; finish

**Files:**
- Modify: `src/recover/parse-photo.ts:166-185`
- Create: `test/recover/fixtures/photo-unlinked.html` (copy of `photo-full.html` with one tag as `<span class="tag tag--no-page">` and the location as plain text)
- Test: `test/recover/parse-photo.test.ts`

- [ ] **Step 1: Write the failing test**

`reads tags and the location that have no page`: parsing `photo-unlinked.html` gives every tag, linked and unlinked, in page order, and the plain-text location.

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run test/recover/parse-photo.test.ts`
Expected: FAIL: the unlinked tag and the location are missing.

- [ ] **Step 3: Implement**

Tags: `tagsEl.find('.tag')` instead of `a.tag`. Location: the link's text if there is one, otherwise the value's own text.

- [ ] **Step 4: Full gate**

Run: `npm run typecheck && npm run lint && npm run format:check && npm test`
Expected: all pass.

- [ ] **Step 5: Manual check in a scratch copy** (not in the repo): build the default example site with an unlisted gallery that has a private tag, open the photo page in each theme, check the muted tag and the unlinked location, and that the private tag page and sitemap entry are gone.

- [ ] **Step 6: Tick obscura-1ccc's items, add `## Summary of Changes`, complete it. Ledger line (no commit).**
