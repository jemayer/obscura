---
# obscura-vvjk
title: Release 0.7.0
status: completed
type: task
priority: normal
created_at: 2027-01-01T15:28:37Z
updated_at: 2027-01-01T16:05:01Z
---

Follow docs/releasing.md. Everything on main since 0.6.1, with Boutique as the headline.

## Narrative

0.6.0 was about the person building the site; 0.7.0 is about the person looking at it. Agreed opening for the changelog:

> A fourth theme, and a better view in the other three. Boutique is a poster in very large type that gives your photos room to breathe. In every built-in theme, visitors can now go from photo to photo, pages keep still while photos load, and screen readers announce each photo in the lightbox. Plus camera data from WebP files, correct shutter speeds, and a sidecar editor that keeps what you typed.

Order: Upgrading, Boutique, Every theme, Editorial / Kiezkicker / Newspaper, Photo data, Sidecar editor, Fixes, For theme authors, Dependencies, Known issue.

Don't call it an accessibility release: nothing was tested with a real screen reader, and several theme changes weren't checked in Firefox.

## Upgrade notes to cover

- npm install is required (ExifReader replaces exifr)
- WebP photos may move within a gallery, because their date is now read
- A tag such as 1.10 gets a new address (it was 1.1)
- New warnings for sidecar values that can't be read
- Wrong fractions already saved in sidecars (1/1 for 0.8 s) stay until corrected
- Copied logo files disappear from dist/; the originals stay
- Recovery finds the default photographer only after a rebuild
- Copies of built-in themes don't get the theme changes by themselves

## Todo

- [x] Dependencies and npm audit: 7 packages in the lockfile updated; only major updates left; obscura-42ab unchanged (cheerio is still 1.2.0), known issue
- [x] Sidecar editor screenshot in the README: not part of the release, moved to obscura-46bq
- [x] Upgrade check on a copy of the real site (0.6.1 against 02a0086, Editorial, Kiezkicker, Newspaper; Boutique built too): no image rewritten, content untouched, no address changed, no clean build needed. Unchanged 0.6.1 copies of the three themes still build (example site)
- [x] Version and changelog
- [x] Merge, green CI on main (#165, be5ab77)
- [x] Tag and GitHub release

## Summary of Changes

Obscura 0.7.0 is published: https://github.com/jemayer/obscura/releases/tag/v0.7.0. Known issue in the notes: obscura-42ab (npm audit), waiting for a new cheerio.
