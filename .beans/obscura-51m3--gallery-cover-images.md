---
# obscura-51m3
title: Gallery cover images
status: draft
type: feature
priority: normal
created_at: 2026-03-05T13:14:44Z
updated_at: 2026-03-05T13:14:44Z
---

## Problem

On the gallery index page (`/photography/`), each gallery is represented by... its first photo? A random photo? The photographer has no control over which image represents each gallery. The cover image is the gallery's first impression — it should be intentional.

## Requirements

- Add an optional `cover` field to gallery entries in `site/config/galleries.yaml`, referencing a photo slug within that gallery
- If `cover` is set, use that photo's thumbnail as the gallery's representative image on the index page
- If `cover` is omitted, fall back to the current behavior (first photo by date, or first in directory order)
- Validate at build time: if `cover` references a photo that doesn't exist in the gallery, hard error

## Considerations

- The `GalleryEntry` type in `src/types.ts` would need a new optional `cover?: string` field
- The gallery index template needs to look up the cover photo's thumbnail path
- This could later extend to showing the cover image in other contexts (RSS, social sharing, etc.)
