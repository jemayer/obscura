---
# obscura-x1u5
title: validate shows absolute paths in the EXIF warning
status: completed
type: bug
priority: low
created_at: 2026-12-27T23:41:32Z
updated_at: 2026-12-27T23:44:39Z
---

npm run validate lists photos with incomplete EXIF data by their absolute path, e.g.

  - /Users/…/site/content/photos/sample/noexif.jpg (no EXIF data)

The build shows them relative to the project (site/content/photos/…), because it passes projectDir to exifListMessage; validate calls exifListMessage(galleryWarnings) without it (src/validate.ts).

- [x] validate passes the project directory, so the paths match the build
- [x] Test for the relative path

## Summary of Changes

validate passes the project directory to exifListMessage, so the EXIF list shows site/content/photos/… like the build. Test in test/validate-content.test.ts.
