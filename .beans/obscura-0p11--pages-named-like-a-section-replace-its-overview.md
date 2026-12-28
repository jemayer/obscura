---
# obscura-0p11
title: Pages named like a section replace its overview
status: todo
type: bug
priority: normal
created_at: 2026-12-28T21:28:24Z
updated_at: 2026-12-28T21:28:24Z
---

A page `photography.md` or `blog.md` in `site/content/pages/` silently replaces the overview at the same address; `tags.md` and `locations.md` are overwritten by the overview, if there is one. Neither build nor validate says so.

**Decision (maintainer, 2026-12-28):** a warning, not an error: someone may replace an overview on purpose.

Found in the documentation check, 2026-12-28.

## Todo
- [ ] Warn in `src/content-file-names.ts` for photography, blog, tags, locations, ignoring case
- [ ] Build, dev and validate
- [ ] Tests and docs (content-model.md "Pages", PRD error table)
