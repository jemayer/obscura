---
# obscura-3cbm
title: 'Docs: corrections from the documentation check'
status: completed
type: task
priority: normal
created_at: 2026-12-28T21:28:24Z
updated_at: 2026-12-28T22:12:03Z
---

Small corrections found on 2026-12-28.

## Todo
- [x] PRD: complete the error table (duplicate photo names, invalid frontmatter, missing `page:` target, unknown theme, invalid language). CONTRIBUTING, "Error Policy": keep the rule and a few examples, link to the table
- [x] CLAUDE.md, "never pass silently": where existing code still does, it is a bug, not a pattern to copy
- [x] ADR-016: dated addendum, oversized old images are removed by normal builds since the ADR-013 addendum
- [x] CONTRIBUTING, "Tickets": `beans show <id>` instead of a ticket that is not in the repo
- [x] configuration.md, "Image Sizing": the low-resolution warning appears only when a photo is processed, not on cached builds
- [x] AGENTS.md with one line pointing to CLAUDE.md

## Summary of Changes

All six corrections made. The PRD's table now also has the other cases found in the code: unreadable config files, damaged photos, template errors, image settings, shared tag URLs and outdated photo slugs. Claims about errors and the cached low-resolution warning were checked against the code or on a scratch site.
