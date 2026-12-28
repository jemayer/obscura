---
# obscura-xrzq
title: 'Photo shortcodes outside posts: unknown ones vanish, gallery texts don''t render them'
status: completed
type: bug
priority: normal
created_at: 2026-12-28T15:51:00Z
updated_at: 2026-12-28T17:52:46Z
---

Posts resolve shortcodes through the slug index and fail the build on unknown or ambiguous ones. Elsewhere they do not:

- **Pages and the homepage text** (`pages/*.md`, `pages/index.md`): an unknown photo becomes an HTML comment (`photo not found`) without a warning (`replaceShortcodes()` in `src/rendering.ts`). An ambiguous bare slug takes the first match.
- **Gallery texts** (`photos/index.md`, `photos/<gallery>/index.md`): shortcodes are not replaced and appear as raw text. Recovery already writes shortcodes into these files (`src/recover/parse-gallery.ts`).

The docs promise a build error. Found in the documentation review (obscura-4n29, F2).

## Todo
- [x] Pages and homepage text: same check and error as posts
- [x] Gallery texts: render shortcodes, with the same check
- [x] `validate` reports both
- [x] Tests, and the shortcode section in the docs

**Docs:** when this is fixed, update "Photo Shortcode" in `docs/content-model.md`, `validate` in `docs/cli.md` and the error table in the PRD.

## Summary of Changes

- Pages, the homepage text and gallery texts resolve their shortcodes through the slug index when loaded: an unknown or ambiguous photo stops the build and names the file, as in posts.
- Gallery texts (gallery pages and overview) render shortcodes as photo cards; the three themes' CSS places them.
- `validate` has a new "gallery texts" step, and "pages" covers shortcodes and the homepage text.
- `recover` also finds hidden photos that only a gallery text embeds; otherwise the recovered site would no longer build.
- Docs: content-model, cli, theming, PRD.
