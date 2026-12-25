---
# obscura-5mi8
title: 'Build output: one-line EXIF warning summary, --with-warnings for the list'
status: completed
type: feature
priority: normal
created_at: 2026-12-24T23:45:29Z
updated_at: 2026-12-24T23:53:41Z
---

npm run build prints one line per photo with incomplete EXIF (93 of 105 lines on the real site). Show one summary line instead and the full list with --with-warnings.

- [x] Design doc
- [x] build() returns EXIF findings as data, one per photo
- [x] Plain and live reporters: summary line or full list (relative paths)
- [x] --with-warnings for build (dev prints no end-of-build warnings, unchanged)
- [x] docs/cli.md (and PRD error policy)
- [x] Full suite green, checked on a copy of the real site

## Summary of Changes

- build() returns EXIF findings as data (BuildResult.exifWarnings), merged to one entry per photo: a photo that just got its sidecar was listed twice before.
- Plain and live reporters show one summary line by default (the maintainer's wording); --with-warnings shows the full list with project-relative paths. Other warnings stay in full.
- docs/cli.md and the PRD error policy updated; design doc in docs/superpowers/specs/2026-12-25-build-warnings-summary-design.md.
- On a copy of the real site: 105 lines of output become 7.

Follow-up (maintainer): the hint goes on its own indented line, and one empty line (never two) sets apart the notices, the warnings and the final ✓ line, in plain and live output.
