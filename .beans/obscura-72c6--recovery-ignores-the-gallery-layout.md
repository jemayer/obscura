---
# obscura-72c6
title: Recovery ignores the gallery layout
status: completed
type: bug
priority: low
created_at: 2026-12-18T23:14:02Z
updated_at: 2026-12-29T12:47:41Z
---

`npm run recover` never recovers a gallery's layout (grid or masonry).

`detectLayout` in `src/recover/parse-gallery.ts:22` looks for the classes `gallery--grid` and `gallery--masonry`, but no built-in theme emits them. Editorial and Kiezkicker write the layout as `data-default-layout` on `.gallery-grid` (`themes/*/templates/gallery.html`). So a gallery set to `layout: masonry` comes back without a layout and falls back to the site default.

Found during the Kiezkicker theme work (obscura-fbhy).

- [x] Read `data-default-layout` from `.gallery-grid` (keep the old classes as a fallback)
- [x] Round-trip test: a gallery with `layout: masonry` is recovered as masonry, for Editorial and Kiezkicker (Newspaper has no layouts and stays without the attribute)
- [x] Add `.gallery-grid[data-default-layout]` to the recovery hooks table in `docs/theming.md`

**Docs:** when this is fixed, update what `recover` does and doesn't restore in `docs/cli.md`.

When fixed, also remove `layout` from the "Check by hand" list in `src/recover/report.ts` (and `gallery_default_layout`, if that is recovered too).

## Summary of Changes

- Recovery reads `data-default-layout` from `.gallery-grid`, also on sites that are already live.
- `gallery_default_layout` is recovered from the homepage; a gallery gets a `layout` only where it differs, or when the homepage shows no photos.
- `recovery-report.md` lists the two settings only when the pages didn't show them (always for Newspaper).
