---
# obscura-fzty
title: Photo shortcode in code stops the build when the photo doesn't exist
status: todo
type: bug
priority: low
created_at: 2026-12-29T19:53:20Z
updated_at: 2026-12-29T19:53:20Z
---

## Problem

A post that explains the shortcode, such as `{{< photo "gallery/photo" >}}` in inline or fenced code, stops the build with "Photo not found", although the page shows it as text and not as a photo. Workaround: use the name of a photo that exists.

## Cause

`extractShortcodes` (src/markdown.ts) searches the whole Markdown source, code included. It is used for posts, pages, the homepage text and gallery texts. In posts, its result also becomes `referencedPhotos`, so an example that names a real photo probably adds a link from that photo to the post too (not checked).

## Todo

- [ ] Ignore shortcodes in inline and fenced code when checking photos and collecting `referencedPhotos`, in line with what the page shows (src/rendering.ts skips `<pre>` and `<code>`)
- [ ] Tests for posts, pages, homepage text and gallery texts; an unknown photo outside code must still stop the build
- [ ] Docs: check content-model.md
