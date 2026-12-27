---
# obscura-mahy
title: Warn when a photo folder isn't in galleries.yaml
status: completed
type: feature
priority: normal
created_at: 2026-12-27T22:02:27Z
updated_at: 2026-12-27T22:47:25Z
---

A folder under site/content/photos/ that has no entry in site/config/galleries.yaml is ignored silently: a beginner drops in a new folder, builds, and nothing shows up. The build should warn and name the folder (and how to add it).

Found while reviewing the starter configs. The starter galleries.yaml now explains the rule in a comment.

Design: docs/superpowers/specs/2026-12-27-gallery-folder-warnings-design.md (approved). Plan: docs/superpowers/plans/2026-12-27-gallery-folder-warnings.md.

- [x] Function + unit tests (src/gallery-folders.ts)
- [x] Build emits the warnings as events; no post-assets warning without galleries.yaml
- [x] Docs (docs/content-model.md)
- [x] Checked by hand in a scratch copy
- [x] Checks green

## Summary of Changes

- New `src/gallery-folders.ts`: `galleryFolderWarnings(photosDir, slugs, { checkMissingFolders })` compares the folders in site/content/photos/ (symlinks followed, hidden skipped, names in NFC) with the slugs: exact matches first, then case-only matches. Warns for a folder with photos but no entry, a case mismatch, and an entry without a folder, with the maintainer-approved wording.
- `src/build.ts`: called in the validate stage; each message is emitted as a warning event, so build, live view and `npm run dev` show it. `src/config.ts`: `isDefaultGalleryConfig` turns off the entry-without-folder check for the built-in default (galleries.yaml without a galleries list).
- Tests: 13 unit tests (test/gallery-folders.test.ts), 3 build-event tests. 975 tests green.
- `docs/content-model.md`: one paragraph under Gallery Configuration.
- Checked by hand in a scratch copy: all three warnings shown, build carries on.
- Note: a missing galleries.yaml still stops the build (ENOENT); the default applies only to a file without a galleries list.

- Maintainer request after review: the three messages start with ⚠ and indent their second line (like the EXIF summary and the notices); the plain reporter and the live view set every warning printed during the build apart with one empty line before and after (src/reporters/plain.ts, src/tui/build-progress.tsx). 977 tests green.

- Also at the maintainer's request: the two image warnings (max_dimension below the smallest breakpoint; a photo smaller than every breakpoint) use the same ⚠ + indented-second-line format instead of "Warning: ". New test pins the small-photo text. 978 tests green.
