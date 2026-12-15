---
# obscura-d555
title: Derive photo URLs from photo.slug instead of the enclosing gallery
status: todo
type: bug
priority: normal
created_at: 2026-09-26T15:44:34Z
updated_at: 2026-09-26T15:44:34Z
parent: obscura-4kh4
---

Every photo URL in the codebase is built from the **enclosing** gallery rather
than from the photo itself:

```
'/photography/' + gallery.slug + '/' + (photo.slug | bareslug)
```

`photo.slug` is already `<gallery>/<photo>` (ADR-009), so the canonical path is
derivable from the photo alone and the enclosing gallery is redundant. Today the
two always agree, which makes this a **latent** bug and this change a
behaviour-preserving refactor. The moment a photo appears in a gallery that is not
its home, the enclosing-gallery form produces
`/photography/street-photography/brooklyn-bridge/` — a page that does not exist —
breaking both the grid tile link and the lightbox caption permalink
(`themes/editorial/assets/js/lightbox.js:171`).

Worth doing on its own merits and as a prerequisite: it removes the need to touch
URL construction again while adding cross-gallery references.

## Approach

Add a `photopath` filter beside the existing `url` / `absurl` / `bareslug` filters
in `createRenderingEngine` (`src/rendering.ts:118-161`) returning the un-prefixed
`/photography/<photo.slug>/`, so it composes with the existing filters:

```
{{ photo | photopath | url }}      → base-path-relative
{{ photo | photopath | absurl }}   → absolute, for og:url and the sitemap
```

## Sites to convert

Templates (10):

- [ ] `themes/editorial/templates/gallery.html:42` — tile `href`
- [ ] `themes/editorial/templates/gallery.html:52` — `data-pswp-permalink`
- [ ] `themes/editorial/templates/homepage.html:63` — recent-shots `href`
- [ ] `themes/editorial/templates/homepage.html:73` — `data-pswp-permalink`
- [ ] `themes/editorial/templates/tag.html:20` and `:30`
- [ ] `themes/editorial/templates/location.html:20` and `:30`
- [ ] `themes/editorial/templates/photo.html:28` — `og:url`
- [ ] `themes/editorial/templates/sitemap.xml:17`

Code (2):

- [ ] `src/rendering.ts:363` — `renderPhotoPage` output path
- [ ] `src/rendering.ts:700` — `renderPhotoCard` href for post shortcodes

## Todo

- [ ] Add the `photopath` filter with unit tests (including a base-path-prefixed case)
- [ ] Convert all 12 sites above
- [ ] Verify the refactor is a no-op: build `test/fixtures/site` before and after, diff `dist/` recursively, confirm it is byte-identical
- [ ] `npm run typecheck && npm run lint && npm test`
- [ ] Document the filter in `docs/theming.md` alongside the other template filters
- [ ] Commit
