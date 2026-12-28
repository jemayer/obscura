---
# obscura-z3x6
title: Recovery and build count different things as pages
status: completed
type: bug
priority: normal
created_at: 2026-12-28T20:33:29Z
updated_at: 2026-12-28T20:34:47Z
---

Recovery says "2 pages" (content files), the build of the same site "398 pages" (everything generated, feed.xml and sitemap.xml included). Both are right, but it looks as if recovery lost most of the site.

## Todo

- [x] Recovery says what it counts, in the last line, the sitemap line and recovery-report.md
- [x] The build counts only real pages, without feed.xml and sitemap.xml
- [x] Tests, among them: the count matches the HTML files in dist/
- [x] Documentation updated in all places

## Summary of Changes

Recovery ends with "Recovered the content of your site: … 2 pages of your own" and a line saying that the build creates more pages; the sitemap line and recovery-report.md use the same names. The build no longer counts feed.xml and sitemap.xml; a test compares the count with the HTML files in dist/. Tried on a scratch site with a real recovery.

Docs: cli.md explains both numbers; nothing to change elsewhere.

For the changelog: the build reports two pages fewer than before for the same site.
