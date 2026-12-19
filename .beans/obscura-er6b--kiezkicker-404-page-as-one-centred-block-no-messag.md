---
# obscura-er6b
title: 'Kiezkicker: 404 page as one centred block, no message or links'
status: completed
type: task
created_at: 2026-12-19T21:42:54Z
updated_at: 2026-12-19T21:42:54Z
---

Centre "ABSEITS!" and "404 · page not found" as one block on the page; drop the message and the links beneath (the header menu is always visible).

## Summary of Changes

The 404 template now holds only the title and the code line. `main` and its `.content` become flex columns on that page (`main:has(.kk-offside)`), and `.kk-offside` fills the space and centres both lines horizontally and vertically between header and footer (measured: centred to the pixel horizontally, within 2–5px vertically from the title's tilt and shadow, at 320–1280px). The now unused `.error-page__code/__message/__links` rules are gone from the Kiezkicker stylesheet. Test in test/kiezkicker.test.ts.
