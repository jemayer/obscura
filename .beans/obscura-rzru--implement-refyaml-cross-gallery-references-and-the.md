---
# obscura-rzru
title: Implement .ref.yaml cross-gallery references and the membership line
status: todo
type: feature
priority: normal
created_at: 2026-09-26T15:46:22Z
updated_at: 2026-12-28T00:08:47Z
parent: obscura-4kh4
blocked_by:
    - obscura-xo8s
    - obscura-d555
---

Implement the pointer-file design from the parent bean: a gallery directory may
contain `<name>.ref.yaml` files holding a single `ref: <gallery>/<photo>` key, and
the referenced photo joins that gallery without the file being copied.

## Loading

Ref resolution needs **two passes**, because a ref may point at a gallery that has
not been read yet. Restructure `loadGalleries` (`src/gallery.ts:68`) as:

1. Pass one — unchanged: read each gallery's own image files, register slugs in
   `SlugIndex`, merge EXIF and sidecar metadata.
2. Pass two — new: read `.ref.yaml` files per gallery, resolve each `ref:` against
   the photos loaded in pass one, and append the resolved photo to that gallery.

Put ref parsing in a new `src/refs.ts` (read, validate, return
`{ gallerySlug, targetSlug, filePath }`) so `gallery.ts` stays about assembling
galleries.

Existing filters already tolerate ref files, and this should be locked in by tests
rather than left to chance:

- `isPhotoFile` (`src/sidecar.ts:74`) matches image extensions only, so refs are
  not mistaken for photos.
- `validateGalleryFormats` (`src/image-validation.ts:29`) skips `.yaml`, so refs do
  not trip unsupported-format validation.
- `generateSidecars` iterates image files only, so no sidecar is generated for a ref.
- `SlugIndex` is untouched by refs — they register no slug — so bare-slug
  shortcodes gain **no** new ambiguity errors.
- `dev` watches all of `site/content` (`src/dev.ts:52`), so ref add/change/unlink
  already triggers a rebuild. No watcher change needed.

## Membership on the type

Add `readonly memberOf: readonly string[]` to `Photo` (`src/types.ts:206`) listing
every gallery the photo appears in, home first. `gallerySlug` keeps its current
meaning: the home gallery, and the source of the canonical URL.

`memberOf` is needed only by the membership line on the detail page — the
aggregations use the `gallerySlug` filter below instead, so nothing else has to
consult it.

## Originals-only filter in the aggregations

A borrowed appearance must show in the guest gallery's grid but must **not** be
counted anywhere else. The test is already in the data — `gallerySlug` is the home
gallery, so an original is simply:

```ts
photo.gallerySlug === gallery.slug
```

No `Set`, no slug bookkeeping, and deterministic: it keeps the home appearance
rather than whichever one came first. It is safe because a photo's home gallery is
always among the galleries being iterated (a photo exists only because its
directory is listed in `galleries.yaml`), so the filter can never drop a photo
entirely — only discard the extra sightings.

Note this filters the *appearance*, not the file. Refs are consumed at load time;
by the time these run there are no refs left, just a photo present in two
`photos` arrays. So the filter belongs in each aggregation, not in the loader —
`gallery.photos` must keep the borrowed entry for the grid to render it.

Apply it at:

- [ ] `src/rendering.ts:571` — `renderAll`'s photo-page loop, so one permalink is written
- [ ] `src/rendering.ts:279` — homepage `recent_photos`
- [ ] `src/tags.ts:22` — `buildTagPages`
- [ ] `src/locations.ts:16` — `buildLocationPages`
- [ ] `themes/editorial/templates/sitemap.xml:17` — otherwise duplicate `<loc>` entries; prefer a filtered photo list on `BuildContext` over filtering in the template
- [ ] `src/build.ts:236` — `photoCount`

Deliberate non-targets:

- `gallery.photos.length`, the per-gallery count on the gallery index
  (`gallery-index.html:29`), **should** include borrowed photos.
- The guest gallery's grid and its lightbox sequence, which are the point of the
  feature.

**Accepted consequence:** Recent Shots already restricts to listed galleries
(`rendering.ts:278`), so a photo whose file lives in the unlisted `post-assets` but
is ref'd into a listed gallery drops out of Recent Shots. This follows from
originals-only and gives a clean rule: *if a photo should count in listed contexts,
its home must be a listed gallery* — the same rule that decides which gallery owns
its permalink. Tag and location pages are unaffected; they never filtered on
`listed`.

**Do not dedup by object identity.** `build.ts:161` rebuilds photos via
`{ ...photo, variants, thumbnailPath }` once per gallery per photo, so a shared
photo becomes two distinct objects and a `Set` would silently dedup nothing. Worse,
the `if (result)` branch returns the *same* object when a photo has no variants, so
identity survives in some cases and not others — a fixture without processed images
would pass while the real build failed. The `gallerySlug` filter avoids identity
entirely; keep it that way.

After the `photopath` fix, the `gallery` field in `TagPage` / `LocationPage`
`{ photo, gallery }` pairs is no longer read by any template. Leave the field in
place, but note it now always holds the home gallery.

## Error policy for refs

A ref is an explicit reference by slug, so most malformed cases are hard errors,
matching the shortcode policy in CLAUDE.md. Every message must name the offending
ref file.

Always a hard error:

- [ ] `ref:` is not a full `<gallery>/<photo>` slug (bare slugs are not accepted — a ref is explicit by design)
- [ ] `ref:` points into the gallery that contains the ref file
- [ ] `ref:` points at another ref rather than a real photo
- [ ] two ref files in one gallery resolve to the same photo
- [ ] the file is missing the `ref:` key, is empty, or is not a YAML mapping

### Dangling refs: the target gallery decides

A ref whose target does not exist is **not** always an error, because ADR-011
gitignores originals while `.ref.yaml` files are committed. In a fresh clone or a
CI checkout there are no images at all, so *every* ref dangles — and ADR-011
explicitly promises such a checkout still builds, warning rather than failing.

- [ ] Target gallery loaded at least one photo, but not this one → **hard error.** The photo was renamed, moved or deleted; the ref needs updating. Message should name the ref file, the missing slug, and the likely causes.
- [ ] Target gallery loaded no photos at all → **warn and skip.** This is the images-not-provided case from ADR-011.

Decide per target gallery, not site-wide, so "I have synced `usa-2026` but not
`tokyo-2025`" behaves sensibly. Known hole, accepted: deleting a gallery's *last*
photo downgrades its refs elsewhere to warnings. The warning still reports it.

### The build never deletes a ref

Pruning dangling refs during the build would, in a fresh clone, erase the user's
entire curation and show up as their own deletion in `git status`. The only content
the build writes today is additive (`generateSidecars`); keep it that way. Deliberate
cleanup belongs in a separate opt-in command — see the deferred section.

## Membership line on the detail page

Replace the single back-link at `themes/editorial/templates/photo.html:167-171`
("← Back to <home gallery>", which misleads a visitor who arrived from a guest
gallery) with the photo's full membership, **listed galleries only**:

```
In: USA 2026 · Street Photography
```

Templates need gallery titles, not just slugs, so `renderPhotoPage` should pass
resolved `{ slug, title }` entries. Keep the rendering sensible when a photo
belongs to exactly one gallery, and when every gallery it belongs to is unlisted.
Style it in `themes/editorial/assets/css/` in keeping with the existing
`photo-detail__back` treatment.

## Tests

- [ ] `src/refs.ts` unit tests: valid ref, each hard-error case
- [ ] Dangling ref into a populated gallery fails the build; dangling ref into an empty gallery warns and builds
- [ ] A build with no images present at all succeeds with warnings (the ADR-011 fresh-clone case)
- [ ] No ref file is ever modified or deleted by a build
- [ ] Loader: borrowed photo appears in both galleries; interleaves by capture date in the guest gallery
- [ ] A gallery with **no directory at all**, composed only of refs, builds (`loadPhotosForGallery`, `generateSidecars` and `validateGalleryFormats` all tolerate a missing dir today — assert it)
- [ ] A gallery mixing its own photos and refs
- [ ] One permalink per shared photo; its URL is under the home gallery
- [ ] Exactly one set of WebP variants is produced; the image cache records one entry
- [ ] Tag, location, sitemap and homepage-recent output list a shared photo once, under its home gallery
- [ ] A photo homed in an unlisted gallery and ref'd into a listed one stays out of Recent Shots
- [ ] `photoCount` counts a shared photo once
- [ ] Membership line renders home + guest galleries and omits unlisted ones
- [ ] Add ref files to `test/fixtures/site` to cover this end-to-end in `build.test.ts`

## Documentation

- [ ] `docs/content-model.md` — a "Photos in more than one gallery" section: the `.ref.yaml` format, an example gallery folder, that refs carry no metadata, which gallery owns the permalink, how cycling behaves, and the hard-error cases. Update the gallery-folder layout example and the bare-slug note near line 335
- [ ] `docs/product/PRD.md` — the slug/gallery discussion near line 68 (a slug names the home gallery, not the full membership) and a row in the error-policy table near line 181
- [ ] `docs/getting-started.md` — a short pointer where galleries are introduced
- [ ] `CLAUDE.md` — mention ref files in the Directory Layout section
- [ ] `examples/default-site/` — consider one ref file so `npm run init` shows the feature

## Deferred

- `npm run prune-refs`: an explicit command that lists dangling refs and removes
  them on confirmation, refusing to act when the target gallery is empty. Follows
  the `npm run sidecar` / `npm run migrate` precedent of user-invoked commands
  rather than build side effects.

- `src/recover/` does not reconstruct refs from a built site; a recovered site gets
  the photo in its home gallery only. Offer a follow-up bean rather than widening
  this one.

Note from obscura-1ccc (unlisted galleries): a photo of an unlisted gallery that is referenced into a listed gallery counts as listed, so it appears on its tag and location pages and in the sitemap.
