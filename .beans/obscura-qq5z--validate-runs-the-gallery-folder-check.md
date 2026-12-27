---
# obscura-qq5z
title: validate runs the gallery folder check
status: completed
type: feature
priority: normal
created_at: 2026-12-27T23:41:32Z
updated_at: 2026-12-27T23:44:39Z
---

The build warns when photo folders and galleries.yaml don't line up (folder without an entry, entry without a folder, case mismatch; galleryFolderWarnings in src/gallery-folders.ts, obscura-mahy). npm run validate doesn't run that check, so a content check passes while the build then warns.

- [x] validate shows the same gallery folder warnings as the build, through the message layout
- [x] Test

## Summary of Changes

- validate's checks moved into validateContent(projectDir, out) in src/validate-content.ts, which returns whether the content is valid; src/validate.ts is the thin entry point. This made validate testable (test/validate-content.test.ts, its first tests).
- validate runs galleryFolderWarnings with the same options as the build (no missing-folder check for the built-in default galleries) and shows the warnings through the message layout. Warnings don't fail the validation.
- docs/cli.md lists the folder check.
