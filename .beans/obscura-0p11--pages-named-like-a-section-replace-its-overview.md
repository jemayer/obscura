---
# obscura-0p11
title: Pages named like a section replace its overview
status: completed
type: bug
priority: normal
created_at: 2026-12-28T21:28:24Z
updated_at: 2026-12-28T21:49:40Z
---

A page `photography.md` or `blog.md` in `site/content/pages/` silently replaces the overview at the same address; `tags.md` and `locations.md` are overwritten by the overview, if there is one. Neither build nor validate says so.

**Decision (maintainer, 2026-12-28):** a warning, not an error: someone may replace an overview on purpose.

Found in the documentation check, 2026-12-28.

## Todo
- [x] Warn in `src/content-file-names.ts` for photography, blog, tags, locations, ignoring case
- [x] Build, dev and validate
- [x] Tests and docs (content-model.md "Pages", PRD error table)

## Summary of Changes

One warning per page named like a section (src/content-file-names.ts), ignoring case, in build, dev and validate. It says which one wins: the page (photography, blog) or the overview (tags, locations). Such a page is left out of the warning about awkward names, which would suggest `blog.md` for `Blog.md`.

Known: the page count at the end of the build counts such a page and the overview it shares the address with as two.
