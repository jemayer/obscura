---
# obscura-zvsy
title: 'Shortcodes: accept the photo''s file name, not only its slug'
status: completed
type: feature
priority: normal
created_at: 2026-12-26T14:54:46Z
updated_at: 2026-12-26T16:19:07Z
---

## Problem

A photo shortcode needs the photo's slug: `{{< photo "usa/limg-8634" >}}` works, `{{< photo "usa/LIMG_8634" >}}` fails the build with "Photo not found" (src/slugs.ts:182–215). Camera file names are usually upper case with underscores (`L1005554.jpg`, `IMG_8634.jpg`), so writing the file name, the obvious thing, is a hard error. Found while writing the example posts (obscura-dsza).

## Idea

Run the shortcode's photo part through the same slugify as the photo names (lower case, `_` → `-`) before the lookup, so the file name with or without extension works too. Keep hard errors for photos that really don't exist (error policy).

## Todo

- [x] Slugify the shortcode photo part (and optional extension) before lookup, bare and `gallery/photo` form
- [x] Tests: upper case, underscore, with extension, ambiguous bare name still an error
- [x] docs/content-model.md: shortcodes accept the file name

## Summary of Changes

- Photo shortcodes and `hero_image` accept the photo's file name: any case, `_` or spaces, with or without a photo extension (`usa/LIMG_8634.jpg` → `usa/limg-8634`). The photo part goes through the same slug rules as file names (`normalizeReference` in src/slugs.ts); the gallery part stays as written.
- Missing and ambiguous photos stay hard errors, quoting what was written. Older slugs keep resolving with their warning.
- Rendering had its own photo lookup (src/rendering.ts, shortcode cards and hero_image): it uses the same rules now, and reads names Markdown escapes (`Black & White.jpg`).
- Tests: SlugIndex (case, underscore, extension, umlauts, other dots, missing, ambiguous, outdated), hero_image, and a build with file-name shortcodes including "&". Docs: docs/content-model.md.
- Deferred (review): rendering's second photo index can pick a different photo than SlugIndex when an old slug equals another photo's current slug; NFD file names skip the umlaut rule.
