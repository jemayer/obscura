---
# obscura-89p2
title: 'Kiezkicker: lightbox caption on phones is title and details link'
status: completed
type: task
priority: normal
created_at: 2026-12-19T22:52:23Z
updated_at: 2026-12-19T22:53:27Z
---

On phones (below 48em) the Kiezkicker lightbox caption is the photo's title and the "View details" link to the photo page, nothing else. Theme script only; on wider screens lightbox_display_fields decides as before.

- [x] Caption built by a pure function, tested in a sandbox
- [x] Phone check aligned with the theme's 47.999em
- [x] Docs

## Summary of Changes

The lightbox caption is built by captionHtml(data, displayFields, isPhone) in themes/kiezkicker/assets/js/lightbox.js, exposed as window.KKLightbox.caption and tested in a vm sandbox (test/kiezkicker-lightbox.test.ts). On phones it returns the title and the details link only (checked: tapping the link opens the photo page). The phone check is now (max-width: 47.999em), the theme's breakpoint (it was 48em, so 768px counted as phone). HTML escaping is a string function that also escapes quotes. Checked in the browser at 390, 767, 768 and 1280px: title and details link up to 767px, the full caption from 768px.
