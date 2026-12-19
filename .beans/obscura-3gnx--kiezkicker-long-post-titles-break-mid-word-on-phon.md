---
# obscura-3gnx
title: 'Kiezkicker: long post titles break mid-word on phones'
status: completed
type: bug
priority: normal
created_at: 2026-12-19T17:03:18Z
updated_at: 2026-12-19T21:37:22Z
---

On a 320px phone the blog post title (.post-header h1, ink box) breaks in the middle of a word, e.g. "POLYCHROM / E STREETS". Cause: `overflow-wrap: anywhere` on the h1 combined with Anton at clamp size, so ordinary words that are slightly too wide get split instead of the font shrinking.

Seen on the demo /blog/polychrome/ at 320px (title "Polychrome Streets: notes from the Kiez"). Pre-existing, unrelated to the blog contents page.

- [x] Reproduce at 320px and 375px
- [x] Words fit (smaller clamp floor or hyphens: auto with lang) and only truly unbreakable strings wrap anywhere
- [x] Check page titles (.page-title) and the lead title on /blog/ for the same issue
- [x] Test

## Summary of Changes

The post title (`.post-header h1`) kept the base theme's fixed 3rem: "POLYCHROME" in Anton was 278px against 272px of room at 320px, so an ordinary word split. It now scales with `clamp(2rem, 10vw, 3rem)` (32px at 320px, 3rem from 480px, desktop unchanged). A probe over 13 demo pages at 320–480px found no other title splitting a word that would fit its line (page titles, lead title, contents titles, gallery and photo titles, stickers); only the 58-letter test compound still wraps, as intended. No hyphens: auto, so headlines never get hyphenated at line ends. Test in test/kiezkicker.test.ts.
