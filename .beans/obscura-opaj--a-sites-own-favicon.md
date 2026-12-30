---
# obscura-opaj
title: A site's own favicon
status: draft
type: feature
created_at: 2026-12-30T09:15:57Z
updated_at: 2026-12-30T09:15:57Z
---

Today the favicon belongs to the theme: all three built-in themes link `/assets/theme/images/favicon.svg`, which comes from the theme's `assets/images/`. To use your own, you have to replace the file inside the theme folder, and again after switching themes. No doc mentions favicons.

Idea: a favicon file in the site's own content folder, for example `site/content/images/favicon.svg`, replaces the theme's. No setting: put the file there and it appears. Without one, the theme's favicon stays.

Came up while removing the unused logo files (obscura-ga14).

## To decide

- [ ] Where the file goes (`site/content/images/` is no longer used for anything since obscura-ga14)
- [ ] Which formats: only SVG, or PNG and ICO too? Safari support for SVG favicons needs checking
- [ ] An `apple-touch-icon` for phone home screens: part of this, or later?
- [ ] How themes get it: the build replaces the theme's file in `dist/` (works for custom themes that use the same path, no template change), or a template variable (needed if other formats are allowed)
- [ ] What happens with a file that can't be used, for example the wrong format: warn, never skip it silently

## Todo

- [ ] Build it, for all three themes
- [ ] Tests
- [ ] Docs: content-model.md, theming.md
