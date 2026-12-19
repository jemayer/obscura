---
# obscura-fhij
title: 'Kiezkicker: calmer header, blog lead and gallery index'
status: completed
type: feature
created_at: 2026-12-19T23:58:14Z
updated_at: 2026-12-19T23:58:14Z
---

Three bits of redundancy go from the Kiezkicker theme:

- The header no longer shows the subtitle at any width (it was already hidden below about 1100px). The homepage subline, the browser tab title and the title link's aria-label still carry it.
- The blog lead story has no "Read on" link: the title is the link.
- The gallery index heading is just "Inhalt", without "Photography" (the menu already says where you are).

## Summary of Changes

- Templates (kiezkicker only): `base.html` drops the subtitle and separator spans from the header; `blog-index.html` drops `.kk-lead__more`; `gallery-index.html` drops `.kk-toc__sub`.
- CSS: the rules for those elements are removed, including the 68.749em block that hid the subtitle.
- Tests updated: the header shows only the title, while the tab title and link label keep the subtitle; the lead has no Read on; the heading is exactly "Inhalt". Editorial is untouched (its subtitle tests run with theme: editorial).
- Docs updated.
