---
# obscura-c51x
title: A number as tag stops the build
status: todo
type: bug
created_at: 2026-12-21T19:47:58Z
updated_at: 2026-12-21T19:47:58Z
---

A sidecar with `tags: [2024]` (or any tag YAML reads as a number) stops the build in every theme: `slugifyTag` calls `toLowerCase` on a number (`text.toLowerCase is not a function`, reproduced on 0.3.1 main).

Root cause: `src/metadata.ts` passes sidecar values through as YAML parsed them, although the types say `string`. The same gap let `title: 1984` crash the Newspaper caption (worked around in the theme with `| string`, obscura-uor3).

Fix in the core, once: turn the text fields of a sidecar (title, caption, location, photographer, each tag) into strings when it is read, so themes and later stages get what the types promise. A year as tag or title is ordinary.

## Todo

- [ ] Test: `tags: [2024]` builds, the tag page is /tags/2024/
- [ ] Test: `title: 1984` arrives as the string "1984"
- [ ] Coerce the sidecar's text fields to strings in `src/metadata.ts`
- [ ] Changelog
