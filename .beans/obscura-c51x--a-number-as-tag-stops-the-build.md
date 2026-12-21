---
# obscura-c51x
title: A number as tag stops the build
status: completed
type: bug
priority: normal
created_at: 2026-12-21T19:47:58Z
updated_at: 2026-12-21T21:23:44Z
---

A sidecar with `tags: [2024]` (or any tag YAML reads as a number) stops the build in every theme: `slugifyTag` calls `toLowerCase` on a number (`text.toLowerCase is not a function`, reproduced on 0.3.1 main).

Root cause: `src/metadata.ts` passes sidecar values through as YAML parsed them, although the types say `string`. The same gap let `title: 1984` crash the Newspaper caption (worked around in the theme with `| string`, obscura-uor3).

Fix in the core, once: turn the text fields of a sidecar (title, caption, location, photographer, each tag) into strings when it is read, so themes and later stages get what the types promise. A year as tag or title is ordinary.

## Todo

- [x] Test: `tags: [2024]` builds, the tag page is /tags/2024/
- [x] Test: `title: 1984` arrives as the string "1984"
- [x] Coerce the sidecar's text fields to strings in `src/metadata.ts`
- [x] Changelog

## Summary of Changes

- `src/metadata.ts`: the sidecar's text fields are typed `unknown` as read, and title, caption, location, photographer and each tag go through `text()` (string as is, number/boolean as `String()`, anything else dropped).
- Tests: unit test with numeric title, caption, place, photographer and tags; a fixture build with `title: 1984` and `tags: [2024]` succeeds and writes /tags/2024/.
- Newspaper's `| string` in the caption stays as harmless belt and braces.
- Docs: content-model note under the sidecar fields. Changelog.
