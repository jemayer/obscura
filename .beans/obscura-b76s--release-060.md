---
# obscura-b76s
title: Release 0.6.0
status: completed
type: task
priority: normal
created_at: 2026-12-28T22:39:38Z
updated_at: 2026-12-28T23:00:25Z
---

Follow docs/releasing.md.

**Decided (maintainer, 2026-12-28):** version 0.6.0. Narrative of the changelog, in this order:
1. **Better guardrails:** problems no longer pass silently; your site and files are safer
2. **Better UX:** sidecar editor improvements (hide and show galleries, clearer list), better error messages and warnings
3. Everything else

**Belongs under "Upgrading":** sites that built before can now fail (sidecars that can't be read, wrong photo shortcodes in pages, homepage and gallery texts); `validate` also fails on menu links to missing pages and on files that aren't images; `recover --force` is gone; feed.xml and sitemap.xml no longer count as pages.

## Todo
- [x] Dependencies and npm audit (no fix for obscura-42ab yet: known issue)
- [x] Version and changelog
- [x] Upgrade check on a copy of the real site (0.5.0 against main, all three themes: only style.css changed)
- [x] Merge, green CI on main (#124, 1b40549)
- [x] Tag and GitHub release

## Summary of Changes

Obscura 0.6.0 is published: https://github.com/jemayer/obscura/releases/tag/v0.6.0. Known issue in the notes: obscura-42ab (npm audit), waiting for a new cheerio.
