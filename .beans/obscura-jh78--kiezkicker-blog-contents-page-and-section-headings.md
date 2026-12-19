---
# obscura-jh78
title: 'Kiezkicker: blog contents page and section headings'
status: completed
type: feature
priority: normal
created_at: 2026-12-19T16:44:34Z
updated_at: 2026-12-19T16:49:16Z
---

Blog overview as fanzine contents page (mock A) and label-tape h2 / typewriter h3 (option 1). Spec: docs/superpowers/specs/2026-12-19-kiezkicker-blog-index-design.md. Plan: docs/superpowers/plans/2026-12-19-kiezkicker-blog-index.md. No changes affecting the editorial theme.

- [x] Core passes each post's first photo to the blog index
- [x] Contents page template + CSS
- [x] Section headings
- [x] Docs + changelog

## Summary of Changes

- Core: `renderBlogIndex` passes `post_photos` (post slug → first embedded photo or null) to `blog-index.html`. Editorial ignores it; a guard test pins its blog index (no photos, same list).
- Kiezkicker blog index: the newest post is the lead story (taped photo, red "Latest" label, big title, "Read on →"), the rest a numbered contents list ("In this issue", counted from the oldest post). There is no photo frame without a photo and no list for a single post.
- Section headings in posts and pages: h2 as label-maker tape, h3 typewritten with a red ▸.
- Docs (theming.md, CHANGELOG) updated; checked at 320–1600px, light and dark, audit clean.
