---
# obscura-xrzq
title: 'Photo shortcodes outside posts: unknown ones vanish, gallery texts don''t render them'
status: todo
type: bug
priority: normal
created_at: 2026-12-28T15:51:00Z
updated_at: 2026-12-28T15:54:46Z
---

Posts resolve shortcodes through the slug index and fail the build on unknown or ambiguous ones. Elsewhere they do not:

- **Pages and the homepage text** (`pages/*.md`, `pages/index.md`): an unknown photo becomes an HTML comment (`photo not found`) without a warning (`replaceShortcodes()` in `src/rendering.ts`). An ambiguous bare slug takes the first match.
- **Gallery texts** (`photos/index.md`, `photos/<gallery>/index.md`): shortcodes are not replaced and appear as raw text. Recovery already writes shortcodes into these files (`src/recover/parse-gallery.ts`).

The docs promise a build error. Found in the documentation review (obscura-4n29, F2).

## Todo
- [ ] Pages and homepage text: same check and error as posts
- [ ] Gallery texts: render shortcodes, with the same check
- [ ] `validate` reports both
- [ ] Tests, and the shortcode section in the docs

**Docs:** when this is fixed, update "Photo Shortcode" in `docs/content-model.md`, `validate` in `docs/cli.md` and the error table in the PRD.
