---
# obscura-e97a
title: Fingerprint theme asset URLs
status: todo
type: feature
priority: low
created_at: 2026-12-18T23:19:56Z
updated_at: 2026-12-18T23:19:56Z
---

Theme files are served from fixed addresses (`assets/theme/css/style.css`, `assets/theme/js/lightbox.js`, fonts …). After a deploy, browsers may keep using their cached copy until it expires (on GitHub Pages up to about 10 minutes), so new HTML can show up with an old stylesheet. After a theme switch this looks badly broken; after any CSS change, new elements look unstyled for a while.

Fix: put a short hash of each file's content into its URL (e.g. `style.css?v=3f9a2c`), so a changed file gets a new address and an unchanged one can be cached for a long time.

Found while documenting theme switching (obscura-fbhy, `docs/theming.md` → Switching Themes).

- [ ] Compute content hashes while copying theme (and vendor) assets in `src/theme.ts`
- [ ] Template filter (e.g. `{{ '/assets/theme/css/style.css' | asseturl }}`) that adds the hash and respects `base_path`
- [ ] Use it in `base.html` of editorial and kiezkicker; CSS `url()` references stay relative
- [ ] Contract test: every theme asset link in the HTML carries the hash of the file in `dist/`
- [ ] Docs: filter table and the Switching Themes note in `docs/theming.md`; deployment note on long cache headers
