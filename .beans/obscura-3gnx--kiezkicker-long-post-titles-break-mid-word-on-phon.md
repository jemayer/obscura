---
# obscura-3gnx
title: 'Kiezkicker: long post titles break mid-word on phones'
status: todo
type: bug
priority: normal
created_at: 2026-12-19T17:03:18Z
updated_at: 2026-12-19T17:03:18Z
---

On a 320px phone the blog post title (.post-header h1, ink box) breaks in the middle of a word, e.g. "POLYCHROM / E STREETS". Cause: `overflow-wrap: anywhere` on the h1 combined with Anton at clamp size, so ordinary words that are slightly too wide get split instead of the font shrinking.

Seen on the demo /blog/polychrome/ at 320px (title "Polychrome Streets: notes from the Kiez"). Pre-existing, unrelated to the blog contents page.

- [ ] Reproduce at 320px and 375px
- [ ] Words fit (smaller clamp floor or hyphens: auto with lang) and only truly unbreakable strings wrap anywhere
- [ ] Check page titles (.page-title) and the lead title on /blog/ for the same issue
- [ ] Test
