---
# obscura-z2ek
title: 'Message cleanup: last hand-written validate line, exifListMessage with no photos'
status: completed
type: task
priority: low
created_at: 2026-12-27T23:41:32Z
updated_at: 2026-12-27T23:44:39Z
---

Two small leftovers from the final review of obscura-58u6 (build messages as data):

- [x] src/validate.ts still writes '\n✗ Validation failed — config errors must be fixed first.' by hand; send it through MessageLayout as an error message like the final verdict (same output)
- [x] exifListMessage([]) returns a '0 photos' warning (the old formatExifWarnings returned ''); every caller checks for an empty list first, so document or enforce that it expects at least one photo

## Summary of Changes

- The config-error verdict goes through MessageLayout as an error message (same output).
- exifListMessage returns undefined when no photo is missing anything, like prunedImagesMessage; the type makes callers handle it.
