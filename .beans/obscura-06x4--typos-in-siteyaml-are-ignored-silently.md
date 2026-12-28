---
# obscura-06x4
title: Typos in site.yaml are ignored silently
status: todo
type: bug
priority: low
created_at: 2026-12-28T15:51:00Z
updated_at: 2026-12-28T19:09:15Z
---

These have no effect and give no warning, in `build` or `validate`:

- misspelled setting names (`recent_shot_count`)
- unknown `gallery_default_layout` values (falls back to masonry)
- unknown names in `photo_display_fields` / `lightbox_display_fields`
- `social_links` with an unknown platform or without a URL (documented as ignored)

`npm run validate` also passes a `page:` link in `navigation` to a page that does not exist, while the build fails on it. Misspelled `hero_image`: obscura-vurt.

Found in the documentation review (obscura-4n29, F3).

## Todo
- [ ] Warn about each, naming the value and the valid ones
- [ ] `validate` checks the navigation like the build
- [ ] Tests and docs

**Docs:** when this is fixed, remove the "Check the spelling" paragraph from docs/configuration.md (added in obscura-l5gh).
