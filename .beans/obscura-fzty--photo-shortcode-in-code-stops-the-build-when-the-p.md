---
# obscura-fzty
title: Photo shortcode in code stops the build when the photo doesn't exist
status: completed
type: bug
priority: low
created_at: 2026-12-29T19:53:20Z
updated_at: 2026-12-29T20:48:26Z
---

## Problem

A post that explains the shortcode, such as `{{< photo "gallery/photo" >}}` in inline or fenced code, stops the build with "Photo not found", although the page shows it as text and not as a photo. Workaround: use the name of a photo that exists.

## Cause

`extractShortcodes` (src/markdown.ts) searches the whole Markdown source, code included. It is used for posts, pages, the homepage text and gallery texts. In posts, its result also becomes `referencedPhotos`, so an example that names a real photo probably adds a link from that photo to the post too (not checked).

## Todo

- [x] Ignore shortcodes in inline and fenced code when checking photos and collecting `referencedPhotos`, in line with what the page shows (src/rendering.ts skips `<pre>` and `<code>`)
- [x] Tests for posts, pages, homepage text and gallery texts; an unknown photo outside code must still stop the build
- [x] Docs: check content-model.md

## Summary of Changes

- `extractShortcodes` leaves out inline and fenced code, found with the Markdown parser. Everything else is checked as before, so an unknown photo outside code still stops the build.
- Confirmed: an example that named a real photo did link that photo's page back to the post. It doesn't any more.
- #105 had documented the old behaviour as a side effect ("even inside a code example"); content-model.md now says the opposite.
