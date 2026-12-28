# Hidden Photos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One rule at both levels: `listed: false` builds the page, reachable by its link, but leaves it out of every list. New for photos (sidecar); for galleries it replaces #79's stricter behaviour.

**Architecture:** Gallery loading splits each gallery's photos once: `Gallery.photos` keeps the listed ones (every list, core and theme, reads it), the new `Gallery.hiddenPhotos` the hidden ones. Image processing, the photo index (shortcodes, `hero_image`) and photo pages cover both. #79's listed-galleries filters for tags, locations, collisions and the sitemap's photo entries are removed, and every gallery gets its page. Themes mark a hidden photo's page for recovery; recovery fetches unlisted galleries' pages.

**Tech Stack:** TypeScript (strict, ESM), Vitest, Nunjucks, cheerio (recovery).

**Spec:** `docs/superpowers/specs/2026-12-28-hidden-photos-design.md` (ticket obscura-cgf1)

## Global Constraints

- Only the YAML boolean `false` hides a photo. Absent or `true`: listed. Any other value: warning, photo stays listed.
- A hidden photo's page is built at its usual URL; shortcodes and `hero_image` resolve it.
- Gallery `listed: false`: page built (new), not on the gallery index, page not in the sitemap, no previous/next gallery, photo pages don't link back to it; its photos are not in recent shots, but ARE on tag/location pages and in the sitemap.
- No `noindex`; generated sidecars don't get the field; the sidecar editor doesn't edit it.
- Keep from #79: `groupPhotos`, `location_page_slugs`, the link-only-when-the-page-exists pattern in themes, recovery's link following.
- Prettier only on in-scope files (`src/**`, `test/**`, `themes/*/tests/**`, `scripts/**`), one file at a time; never on templates, CSS, docs or YAML.
- Paths in build messages are project-relative (`site/content/photos/…`).
- Leave everything uncommitted until the maintainer says to commit (CLAUDE.local.md); "Commit" steps below mean: stop at green and continue.

## Review Focus

1. A hidden photo set as `hero_image` is still the homepage hero → Task 2 test.
2. A post embedding a hidden photo renders its photo card in every theme → Task 3 contract test.
3. Every photo of a gallery hidden: the build succeeds, the gallery page is empty, the overview shows 0 photos and no broken cover → Task 2 test.
4. Hidden → listed → hidden on one work dir: the tag page appears and is removed again (stale-page cleanup) → Task 2 test.
5. A hidden photo inside an unlisted gallery: page built, on no tag page, not in the sitemap, not on the unlisted gallery's page → Task 2 test.

---

### Task 1: Read the flag from the sidecar

**Files:**
- Modify: `src/types.ts` (`PhotoMetadata`), `src/metadata.ts`, `src/gallery.ts` (`LoadGalleriesResult`), `src/build.ts` (emit the warnings)
- Create: `src/hidden-photos.ts`
- Test: `test/hidden-photos.test.ts` (unit part), `test/metadata.test.ts`

**Interfaces:**
- Produces: `PhotoMetadata.listed?: false` (set only when hidden); `parseListed(value: unknown): boolean | 'invalid'` in `src/metadata.ts` (`undefined`→`true`, booleans as they are, anything else `'invalid'`); `listedValueWarning(sidecarPath: string): Message` in `src/hidden-photos.ts`; `LoadGalleriesResult.listedWarnings: readonly string[]` (absolute sidecar paths with an invalid value).

- [ ] **Step 1: Failing tests**

```ts
// test/metadata.test.ts
it('hides a photo only for listed: false', () => {
  expect(mergeMetadata(EXIF, { listed: false }).listed).toBe(false);
  expect(mergeMetadata(EXIF, { listed: true }).listed).toBeUndefined();
  expect(mergeMetadata(EXIF, {}).listed).toBeUndefined();
  expect(mergeMetadata(EXIF, { listed: 'false' }).listed).toBeUndefined();
});
it('tells a valid listed value from an invalid one', () => {
  expect(parseListed(undefined)).toBe(true);
  expect(parseListed(false)).toBe(false);
  expect(parseListed('no')).toBe('invalid');
  expect(parseListed(0)).toBe('invalid');
});
// test/hidden-photos.test.ts
it('words the warning for a listed value it cannot read', () => {
  expect(renderMessage(listedValueWarning('site/content/photos/berlin/dsc01.yaml'))).toBe(
    '⚠ site/content/photos/berlin/dsc01.yaml: listed must be true or false, so the photo stays listed.\n' +
      '  Write listed: false, without quotes, to hide the photo.',
  );
});
```

- [ ] **Step 2: Run** `npx vitest run test/metadata.test.ts test/hidden-photos.test.ts` — Expected: FAIL (no `parseListed`, no module).
- [ ] **Step 3: Implement.** `RawSidecar.listed?: unknown`; `mergeMetadata` sets `listed: false` when `parseListed` gives `false`. `loadPhotosForGallery` records the sidecar path when `parseListed` gives `'invalid'` (only when the sidecar has the key). `build.ts` emits one `listedValueWarning(relative(projectDir, path))` per path as a `message` event, the way the galleries stage emits its other warnings.
- [ ] **Step 4: Run** the same tests — Expected: PASS. `npm run typecheck` clean.
- [ ] **Step 5: Stop at green.**

### Task 2: Split the photos, revert the gallery filters

**Files:**
- Modify: `src/types.ts` (`Gallery`), `src/gallery.ts`, `src/build.ts` (image stage, tag/location/collision input, page count), `src/rendering.ts` (`renderAll` gallery and photo pages, `buildPhotoIndex`, `renderSitemap`, comments on `location_page_slugs`), `themes/*/templates/sitemap.xml` if a theme lists gallery pages itself
- Replace: `test/unlisted-galleries.test.ts` → integration part of `test/hidden-photos.test.ts` (delete the old file)
- Test: `test/gallery.test.ts`

**Interfaces:**
- Consumes: `PhotoMetadata.listed` (Task 1).
- Produces: `Gallery.hiddenPhotos?: readonly Photo[]` (absent = none; same order rules as `photos`). Everything that lists reads `photos`; image processing, `buildPhotoIndex`, photo-page rendering and the photo count read `[...photos, ...(hiddenPhotos ?? [])]`.

- [ ] **Step 1: Failing unit test** in `test/gallery.test.ts`: a gallery folder with `a.jpg` (no sidecar) and `b.jpg` (`listed: false`) loads as `photos` = [a], `hiddenPhotos` = [b]; both are in the slug index (`slugIndex.resolve('g/b')` works).
- [ ] **Step 2: Failing integration tests** in `test/hidden-photos.test.ts`, on `buildFixtureWithTheme` (editorial). Prepare: copy `test-gallery/test-photo.jpg` to `test-gallery/hidden-photo.jpg` with a sidecar `listed: false`, `tags: [test, private-client]`, `location: Secret Place`. Tests:
  - `leaves a hidden photo out of its gallery page` — `photography/test-gallery/index.html` links `test-photo/`, not `hidden-photo/`.
  - `still builds the hidden photo's page with its image` — `photography/test-gallery/hidden-photo/index.html` exists and has an `<img src>`.
  - `keeps hidden photos off tag and location pages` — no `tags/private-client/`, no `locations/secret-place/`; `tags/test/index.html` doesn't link `hidden-photo/`.
  - `leaves hidden photos out of the sitemap and recent shots` — neither `sitemap.xml` nor `index.html` contains `hidden-photo`.
  - `does not warn about spellings that only hidden photos use`.
  - `puts photos of unlisted galleries back on tag pages and in the sitemap` — the fixture's `post-assets/post-asset-01` (unlisted gallery) is linked from `tags/test/` and listed in `sitemap.xml`.
  - `builds an unlisted gallery's page, in no list` — `photography/post-assets/index.html` exists and links `post-asset-01/`; `photography/index.html` doesn't link `post-assets/`; `sitemap.xml` doesn't contain `photography/post-assets/<` (the gallery page URL); `index.html` (recent shots) doesn't link `post-asset-01`.
  - Review Focus 1: `keeps a hidden photo as hero_image` — `hero_image: test-gallery/hidden-photo` in `site.yaml`; `index.html` shows its image.
  - Review Focus 3: `builds a gallery whose photos are all hidden` — also hide `test-photo`; build succeeds, `photography/index.html` shows `0 photos` for Test Gallery.
  - Review Focus 4: `brings a photo back when listed, and hides it again` — rebuild the same work dir with the sidecar's `listed: false` removed, then restored: `tags/private-client/index.html` exists after the first rebuild and is gone after the second.
  - Review Focus 5: `hides a photo inside an unlisted gallery` — sidecar of `post-asset-01` gets `listed: false`: its page exists; `tags/test/`, `sitemap.xml` and `photography/post-assets/index.html` don't link it.
  - `warns about a listed value it cannot read` — sidecar `listed: "false"`: the build result's messages contain `listedValueWarning('site/content/photos/test-gallery/hidden-photo.yaml')`, and the photo is on the gallery page.
- [ ] **Step 3: Run** `npx vitest run test/gallery.test.ts test/hidden-photos.test.ts` — Expected: FAIL.
- [ ] **Step 4: Implement** per the Interfaces block. Remove `listed` filtering from `buildTagPages`/`buildLocationPages` input and the collision check; render a gallery page for every gallery (and count it in the page count). The sitemap gets every gallery's photos, but gallery page entries only for listed galleries (pass both to the template, or split in the template, whichever the sitemap template allows without theme changes). Keep `listed` filtering for the gallery index, recent shots and the `galleries` global/argument. Update the code comments that describe #79's behaviour.
- [ ] **Step 5: Run** the tests above, then `npm test` — Expected: PASS. Other tests that asserted #79's gallery behaviour (theme contract, recovery roundtrip, kiezkicker/newspaper) may now fail: fix them in Tasks 3 and 4, and list them in the ledger.
- [ ] **Step 6: Stop at green** (after Tasks 3–4 if Step 5 left failures there).

### Task 3: Themes mark hidden photo pages

**Files:**
- Modify: `themes/{editorial,newspaper,kiezkicker}/templates/photo.html` (string replace, not Prettier)
- Test: `test/theme-contract.test.ts`, `themes/newspaper/tests/newspaper.test.ts`

**Interfaces:**
- Produces: the recovery hook `data-listed="false"` on the `.photo-detail` element of a hidden photo's page, and on no other page.

- [ ] **Step 1: Failing contract tests** (every theme; prepare adds the hidden photo of Task 2 and a post embedding it with `{{< photo "test-gallery/hidden-photo" >}}`):
  - in `keeps the recovery hooks`: `on a hidden photo's page, data-listed="false"` — `$('.photo-detail[data-listed="false"]').length === 1` on the hidden page, `0` on `test-photo`'s page.
  - Review Focus 2: `renders a post's photo card for a hidden photo` — the post page has a card linking `photography/test-gallery/hidden-photo/`.
  - Fix the contract tests that asserted #79's behaviour for unlisted galleries (unlinked tags now come from the hidden photo instead).
  - `renders an unlisted gallery's page without previous/next gallery links` — `photography/post-assets/index.html` exists and links neither `photography/test-gallery/` as previous/next (check each theme's own previous/next markup) — and a photo page of `post-assets` doesn't link `photography/post-assets/`.
- [ ] **Step 2: Failing Newspaper test:** `no "Picture N of M" on a hidden photo's page`.
- [ ] **Step 3: Run** `npx vitest run test/theme-contract.test.ts themes/` — Expected: FAIL on the new tests.
- [ ] **Step 4: Implement:** `{% if photo.metadata.listed == false %} data-listed="false"{% endif %}` inside the opening `.photo-detail` tag in each theme.
- [ ] **Step 5: Run** the same — Expected: PASS.
- [ ] **Step 6: Stop at green.**

### Task 4: Recovery restores the flag

**Files:**
- Modify: `src/recover/parse-photo.ts`, `src/recover/report.ts`, `src/recover/sitemap.ts` (doc comment), `src/recover.ts` (fetch unlisted galleries' pages; comments)
- Test: `test/recover/parse-photo.test.ts`, `test/recover/report.test.ts`, `test/recover/roundtrip.test.ts`, fixture `test/recover/fixtures/photo-hidden.html`

**Interfaces:**
- Consumes: the hook from Task 3.
- Produces: `ParsedPhoto.metadata.listed === false` when the page has `.photo-detail[data-listed="false"]`; `writeSidecar` then writes `listed: false` (it serialises the metadata as it is).

- [ ] **Step 1: Failing tests:**
  - `parse-photo`: `reads a hidden photo` (fixture with the hook) → `metadata.listed === false`; existing fixtures → `listed` undefined.
  - `report`: `unlistedGalleryWarning('x').message` is `'unlisted gallery (no index page); title derived from slug, no description/layout available'` (the pre-#79 text).
  - `report`: `formatReport(...)` always has, right after the counts, this line: Hidden photos (`listed: false`) are recovered only when a post, page, the homepage or `hero_image` links to them; others can't be found.
  - `roundtrip` (every theme): the hidden photo, embedded only by a post, comes back with `listed: false` in its sidecar; the unlisted gallery's photo comes back through the sitemap; the unlisted gallery comes back from its own page with its real title (`Post Assets`, not `post-assets`) and `listed: false`, and the report has no "title derived from slug" warning for it.
  - A unit test for the fallback: when fetching `/photography/<slug>/` fails (404, a site built before 0.5.0), the gallery is synthesised as today (`title: slug`, `listed: false`) with `unlistedGalleryWarning`. Put the fetch-or-synthesise decision in a small exported function so it can be tested without a server.
- [ ] **Step 2: Run** `npx vitest run test/recover/` — Expected: FAIL on the new tests.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run test/recover/` — Expected: PASS.
- [ ] **Step 5: Stop at green.**

### Task 5: Documentation, in tables

**Files:**
- Modify: `docs/content-model.md`, `docs/theming.md`, `docs/cli.md`, `examples/default-site/site/config/galleries.yaml` (comment), the ticket

- [ ] **Step 1: `docs/content-model.md`.** Gallery `listed` reworded to the one rule (page built, in no list) plus a pointer; a new section "Hiding photos" with the sidecar field and this table:

| | Gallery `listed: false` (`galleries.yaml`) | Photo `listed: false` (sidecar) |
|---|---|---|
| Gallery overview (`/photography/`) | not shown | shown; the photo isn't in the cover or count |
| Gallery page | built, reachable by its link; not in the sitemap, no previous/next gallery, photo pages don't link to it | built, without the photo |
| Photo page | built | built |
| Homepage recent shots | left out | left out |
| `hero_image` | works | works |
| Tag and location pages | photos shown | photo left out; a tag or location only it has gets no page |
| Previous/next, "photo N of M" | — | skipped; its own page has none |
| Shortcodes in posts and pages | work | work |
| `sitemap.xml` | photos listed | photo left out |
| `npm run recover` | photos recovered from the sitemap; the gallery from its page, with title, description, layout and `listed: false` | recovered if a post, page, the homepage or `hero_image` links it; `listed: false` is restored |

  Plus: neither is private; values (`false` only, anything else warns); typical uses (post assets → unlisted gallery; one photo for a post that shouldn't show in a gallery → hidden photo).
- [ ] **Step 2: `docs/theming.md`.** `gallery.photos` = the photos the gallery shows; `gallery.hiddenPhotos`; `photo.metadata.listed`; the `data-listed="false"` hook in the recovery hooks list; `tag_page_slugs`/`location_page_slugs` reworded (a tag only hidden photos have has no page).
- [ ] **Step 3: `docs/cli.md`.** Recovery: unlisted galleries recovered from the sitemap again; hidden photos only when linked, flag restored. Validate/build: the `listed` warning.
- [ ] **Step 4: starter `galleries.yaml`** comment: the one rule for galleries (page built and reachable by its URL, not on the gallery overview, in Recent Shots or the sitemap), plus one line pointing to hiding single photos in the sidecar.
- [ ] **Step 5: Full gate** `npm run typecheck && npm run lint && npm run format:check && npm test` — Expected: exit 0. Tick the ticket, add "## Summary of Changes", complete it.
