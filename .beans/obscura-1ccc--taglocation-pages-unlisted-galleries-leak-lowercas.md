---
# obscura-1ccc
title: 'Tag/location pages: unlisted galleries leak, lowercased names, duplicated grouping'
status: completed
type: bug
priority: normal
created_at: 2026-10-07T19:01:35Z
updated_at: 2026-12-28T00:22:12Z
---

Found while validating an external code review (qwen3.6, point 8), 2026-10-07. All behaviour was reproduced with real builds on a copy of examples/default-site.

## 1. Unlisted galleries leak onto public index pages
**Decision (2026-10-07):** `listed: false` means *only reachable by direct link or from a post/page*. The photo permalink pages are still rendered (shortcodes and photo cards link to them), but the photos appear in no public index.

Today, a photo in an unlisted gallery (test: gallery `hidden`, tag `private-client`, location "Secret Place") appears on `tags/index.html`, `tags/private-client/`, `locations/index.html`, `locations/secret-place/` and in `sitemap.xml`. The homepage's recent shots already exclude unlisted galleries (`src/rendering.ts:276-278`), so the code is inconsistent with itself.

## 2. Location (and tag) names are shown in lowercase
Grouping lowercases the key (correct: "Hamburg" and "hamburg" belong on one page), but the lowercased key is also used for display: the heading and `<title>` read "location: fehmarn, germany". Tags have the same mechanism.

## 3. Duplicated logic
`src/tags.ts` and `src/locations.ts` are near-identical copies, and the date-desc comparator is copied a third time in `src/rendering.ts:279`. The review proposed a generic `buildIndexPages<T>(…, PageType)`. Prefer something simpler: `groupPhotos(galleries, photo => string[])` plus a shared `byDateDesc`, keeping `TagPage` / `LocationPage` as they are. No speculative camera/date index types.

## Todo
- [x] Shared grouping helper + `byDateDesc`; `buildTagPages` / `buildLocationPages` / recent shots use them
- [x] ~~Group case-insensitively, display the first original spelling found~~ Dropped: lowercase display is intentional (maintainer decision, 2026-12-11). Grouping is now by slug since obscura-tg22, which also covers case-insensitivity.
- [x] Remove duplicate tags within a single photo (e.g. `[Berlin, berlin]` currently lists the photo twice; inferred from the code, add a test)
- [x] Exclude unlisted galleries from tag pages, location pages, both indexes and `sitemap.xml` (gallery pages are already excluded; photo permalinks of unlisted galleries must go too)
- [x] Audit for other places that list photos across galleries (hero image selection, feed, related photos, …) and apply the same rule
- [x] Decide whether permalink pages of unlisted photos get `<meta name="robots" content="noindex">`. It fits "only reachable by direct link", but is optional. Decided: no (maintainer, 2026-12-27): post-assets photos are meant to be found
- [x] Consider the interaction with obscura-rzru (.ref.yaml cross-gallery references): a photo from an unlisted gallery that's referenced into a listed gallery should count as listed (note added to obscura-rzru)
- [x] Tests: unlisted photo absent from all indexes and the sitemap, but its permalink exists; duplicate tags
- [x] Docs: `docs/content-model.md` explains exactly what `listed: false` does (behaviour change: unlisted photos disappear from tag/location pages and the sitemap)

## Update (2026-12-11)

- **Point 2 is not a bug.** The maintainer decided lowercase tag and location names are intentional. Do not "fix" the display; `test/locations.test.ts` and `test/tags.test.ts` expect lowercase on purpose.
- **obscura-tg22 (PR #14) changed `src/tags.ts` and `src/locations.ts`:** both now group by slug (`slugifyTag` / `slugifyLocation`), so spellings that share a URL share one page, and `build.ts` warns about such collisions via `findSlugCollisions`. The two files are still near-identical, so point 3 (shared grouping helper) still applies.
- **When excluding unlisted galleries (point 1):** the new collision warnings in `build.ts` collect tags and locations from *all* galleries, unlisted included. Apply the same listed-only rule there, or a private tag could show up in a warning about a public one.

## Summary of Changes

- `src/photo-groups.ts`: `groupPhotos` and `byDateDesc`, shared by `buildTagPages`, `buildLocationPages` and the homepage's recent shots. A photo is listed once per tag, even as `[Berlin, berlin]`.
- Core: tag pages, location pages, the spelling-collision warnings and `sitemap.xml` use listed galleries only. Photo pages of unlisted galleries are still built, without `noindex`. A configured `hero_image` still works. New template global `location_page_slugs`.
- Themes (editorial, newspaper, kiezkicker): on photo pages a tag or location links only when its page exists; otherwise a muted `span.tag.tag--no-page` (Newspaper: grey box; Kiezkicker: paper sticker with dim outline, no shadow; Editorial: its usual tag colour without hover) or plain text.
- Recovery: unlisted photos aren't in the sitemap anymore, so `site:recover` also fetches photo pages linked from posts, pages and the homepage, plus the configured `hero_image` (maintainer decision). A photo linked from nowhere isn't recovered. It reads unlinked tags and plain-text locations.
- Tests: `test/photo-groups.test.ts`, `test/unlisted-galleries.test.ts` (incl. listed → unlisted → listed in one workdir, every gallery unlisted), theme contract, per-theme style tests, `test/recover/linked-photos.test.ts`, roundtrip with a post-embedded unlisted photo.
- Docs: content-model (`listed: false`, unlisted isn't private), theming (`location_page_slugs`, link pattern), cli (recovery of unlisted photos), starter `galleries.yaml` comment.
- The recovery report says, for each unlisted gallery, that only its linked photos were recovered and it may have had more.
- Editorial's tag colour (≈3.4:1, all tags, pre-existing) is accepted as is (maintainer decision, 2026-12-28).
