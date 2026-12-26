---
# obscura-zvsy
title: 'Shortcodes: accept the photo''s file name, not only its slug'
status: todo
type: feature
created_at: 2026-12-26T14:54:46Z
updated_at: 2026-12-26T14:54:46Z
---

## Problem

A photo shortcode needs the photo's slug: `{{< photo "usa/limg-8634" >}}` works, `{{< photo "usa/LIMG_8634" >}}` fails the build with "Photo not found" (src/slugs.ts:182–215). Camera file names are usually upper case with underscores (`L1005554.jpg`, `IMG_8634.jpg`), so writing the file name, the obvious thing, is a hard error. Found while writing the example posts (obscura-dsza).

## Idea

Run the shortcode's photo part through the same slugify as the photo names (lower case, `_` → `-`) before the lookup, so the file name with or without extension works too. Keep hard errors for photos that really don't exist (error policy).

## Todo

- [ ] Slugify the shortcode photo part (and optional extension) before lookup, bare and `gallery/photo` form
- [ ] Tests: upper case, underscore, with extension, ambiguous bare name still an error
- [ ] docs/content-model.md: shortcodes accept the file name
