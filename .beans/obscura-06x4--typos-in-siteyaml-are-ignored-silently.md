---
# obscura-06x4
title: Typos in site.yaml are ignored silently
status: completed
type: bug
priority: low
created_at: 2026-12-28T15:51:00Z
updated_at: 2026-12-28T22:07:13Z
---

These have no effect and give no warning, in `build` or `validate`:

- misspelled setting names (`recent_shot_count`)
- unknown `gallery_default_layout` values (falls back to masonry)
- unknown names in `photo_display_fields` / `lightbox_display_fields`
- `social_links` with an unknown platform or without a URL (documented as ignored)

`npm run validate` also passes a `page:` link in `navigation` to a page that does not exist, while the build fails on it. Misspelled `hero_image`: obscura-vurt.

Found in the documentation review (obscura-4n29, F3).

## Todo
- [x] Warn about each, naming the value and the valid ones
- [x] `validate` checks the navigation like the build
- [x] `navigation`: warn about an unknown word (`photografy`) only if no page has that name: `url: about` works today
- [x] `navigation`: warn about entries without `label` or `url`, which disappear today
- [x] `navigation`: use `mailto:` and `tel:` links as written (today `/mailto:…/`)
- [x] Tests and docs

**Docs:** when this is fixed, remove the "Check the spelling" paragraph from docs/configuration.md (added in obscura-l5gh).

## Summary of Changes

`src/config-warnings.ts` warns about unknown setting names (with a suggestion), an unknown `gallery_default_layout`, unknown display fields, settings that should be a list, and incomplete or unknown entries in `navigation` and `social_links`. The warnings are part of loading the config, so the build, `dev`, `validate` and the sidecar editor all show them. `navigationWarnings()` reports words that are neither a section nor a page; `validate` now checks the menu like the build. `mailto:` and `tel:` links are used as written, and `recover` keeps them.

Also in `galleries.yaml`: unknown fields (`listd: false` left a gallery listed) and an unknown `layout`, which now falls back to `gallery_default_layout` (`galleryEntryWarnings()`).
