---
# obscura-ga14
title: Logo files are copied into every site but no theme uses them
status: completed
type: task
priority: normal
created_at: 2026-12-28T15:51:00Z
updated_at: 2026-12-30T09:17:58Z
---

`src/build.ts` (step 12b) copies `site/content/images/logo-light.svg` and `logo-dark.svg` to `dist/assets/images/` and sets the globals `has_logo_light` / `has_logo_dark`. No built-in theme uses them, and no doc mentions them. The example site ships both files. A custom theme may rely on them.

Found in the documentation review (obscura-4n29, F4).

## Todo
- [x] Decide: remove, or support a logo in the themes and document it (removed)
- [x] If removed: note for theme authors in the changelog (written at release time, from the text below)

## Summary of Changes

Removed the copy step and the globals `has_logo_light` / `has_logo_dark` from `src/build.ts`, and both logo files from the example site. The themes stopped showing a logo with the homepage redesign in March 2026 (`5575aad`).

The next build of a site that has logo files deletes the copies in `dist/` and lists them; the originals in `site/content/images/` stay.

**For the changelog, "For theme authors":** Obscura no longer copies `site/content/images/logo-light.svg` and `logo-dark.svg`, and `has_logo_light` / `has_logo_dark` no longer exist. A custom theme that shows a logo should keep the file in its own `assets/images/` and link it as `/assets/theme/images/…`.

A site's own favicon, which came up here, is obscura-opaj.
