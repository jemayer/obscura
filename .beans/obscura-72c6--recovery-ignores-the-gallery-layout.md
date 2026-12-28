---
# obscura-72c6
title: Recovery ignores the gallery layout
status: todo
type: bug
priority: low
created_at: 2026-12-18T23:14:02Z
updated_at: 2026-12-28T18:28:22Z
---

`npm run recover` never recovers a gallery's layout (grid or masonry).

`detectLayout` in `src/recover/parse-gallery.ts:22` looks for the classes `gallery--grid` and `gallery--masonry`, but no built-in theme emits them. Editorial and Kiezkicker write the layout as `data-default-layout` on `.gallery-grid` (`themes/*/templates/gallery.html`). So a gallery set to `layout: masonry` comes back without a layout and falls back to the site default.

Found during the Kiezkicker theme work (obscura-fbhy).

- [ ] Read `data-default-layout` from `.gallery-grid` (keep the old classes as a fallback)
- [ ] Round-trip test: a gallery with `layout: masonry` is recovered as masonry, for every built-in theme
- [ ] Add `.gallery-grid[data-default-layout]` to the recovery hooks table in `docs/theming.md`

**Docs:** when this is fixed, update what `recover` does and doesn't restore in `docs/cli.md`.

When fixed, also remove `layout` from the "Check by hand" list in `src/recover/report.ts` (and `gallery_default_layout`, if that is recovered too).
