---
# obscura-5o93
title: Optional image description (alt text) in the sidecar
status: draft
type: feature
created_at: 2026-12-29T22:01:14Z
updated_at: 2026-12-29T22:01:14Z
---

Accessibility: let the photographer write what is in a picture, for people who use a screen reader. Title, place and date (obscura-jwxp) say where and when, not what the photo shows.

An optional sidecar field, for example `alt: Two people share a red umbrella in the rain`. If it is filled in, it becomes the `alt` of every image of that photo; if not, the fallback from obscura-jwxp stays. With the core filter `photoalt` this is one place in the code, and all themes that use the filter get it.

## To decide

- Name of the field: `alt` or `description`
- Written into newly generated sidecars as an empty field, or only documented
- Sidecar editor: a field of its own, and how it differs from the caption there (a caption adds to the picture, the description replaces it)
- Whether `validate` should be able to list photos without a description
- Whether `recover` can and should read it back from a built site
- Decorative images: whether an intentionally empty description is possible
