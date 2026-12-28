---
# obscura-cgf1
title: 'Hide single photos with listed: false in their sidecar; unlisted galleries back to 0.4.2'
status: completed
type: feature
priority: high
created_at: 2026-12-28T01:40:17Z
updated_at: 2026-12-28T02:12:10Z
---

Maintainer decision (2026-12-28), before 0.5.0: a gallery's listed: false goes back to its 0.4.2 behaviour (no overview entry, no gallery page, no recent shots; its photos are on tag and location pages and in the sitemap again). Instead, listed: false in a photo's sidecar hides that one photo from every list (its gallery's grid, cover and count, tag and location pages, recent shots, previous/next, sitemap); its page is still built. #79 (obscura-1ccc) is unreleased, so nothing released is taken back. Private galleries are not a goal.

Design: docs/superpowers/specs/2026-12-28-hidden-photos-design.md

## Summary of Changes

- **One rule at both levels:** `listed: false` builds the page, reachable by its link, but leaves it out of every list. Documented in docs/content-model.md ("Unlisted Galleries and Hidden Photos", with a table comparing both), docs/theming.md ("Hidden photos"), docs/cli.md and the starter galleries.yaml.
- **Photos:** `listed: false` in a sidecar. `Gallery.photos` holds only listed photos, so every list in core and themes leaves hidden ones out; new `Gallery.hiddenPhotos`; `everyPhoto()` for image processing, the photo index (shortcodes, hero_image), photo pages and counts. Any value other than true/false warns in the build and in `npm run validate`; the photo stays listed.
- **Galleries:** `listed: false` now builds the gallery page (not on the overview, not in the sitemap, no previous/next gallery, photo pages don't link back). #79's stricter behaviour is reverted: their photos are on tag/location pages and in the sitemap again.
- **Themes:** `data-listed="false"` on `.photo-detail` of a hidden photo's page (recovery hook, checked by the theme contract).
- **Recovery:** restores `listed: false` from the hook; fetches unlisted galleries' pages directly for title, description, layout and own text (`recoverUnlistedGallery`), falling back to the slug for sites built before 0.5.0 (404) and naming the error otherwise. The report says that hidden photos linked from nowhere can't be recovered.
- **For the 0.5.0 changelog:** gallery `listed: false` now builds the page (new) and its photos stay on tag/location pages and in the sitemap (as in 0.4.2; #79 is superseded before release); hidden photos are new; theme authors: `gallery.photos` excludes hidden photos, `gallery.hiddenPhotos`, `photo.metadata.listed`, the `data-listed` hook.
- Tests: 1058 pass.

## Follow-up (maintainer, 2026-12-28)

- An empty `listed:` (YAML null) stays listed and warns, for photos and galleries (maintainer decision; an intermediate version counted it as not set).
- Galleries in galleries.yaml follow the same rule as photos: only `false` unlists, any other value warns (build and validate) and the gallery stays listed. Before, `listed: 0` unlisted a gallery silently. New `loadGalleryConfigWithWarnings`, `galleryListedValueWarning`.
- Tests: 1061 pass.
