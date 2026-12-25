---
# obscura-eipw
title: 'Newspaper: tags used only by blog posts link to a missing page'
status: completed
type: bug
priority: normal
created_at: 2026-12-25T01:10:48Z
updated_at: 2026-12-25T01:12:59Z
---

Tag pages are built from photo tags only (src/tags.ts). The newspaper blog post links every post tag to /tags/<slug>/, so a tag no photo has leads to a 404 (sample site: /tags/obscura/, /tags/getting-started/). Editorial and Kiezkicker show post tags as plain labels.

Fix: a global tag_page_slugs (the slugs that have a tag page); the template links a tag only when its page exists, plain label otherwise.

- [x] Failing theme test
- [x] Global + template
- [x] docs/theming.md
- [x] Full suite green

## Summary of Changes

New template global `tag_page_slugs` (renderAll, beside nav_items). The newspaper blog post links a tag only when `(tag | slugifytag) in tag_page_slugs`, otherwise a plain span with class tag (same look). docs/theming.md documents the global and the `slugifytag` filter. Sample site: the Welcome post's tags obscura and getting started are plain labels now.
