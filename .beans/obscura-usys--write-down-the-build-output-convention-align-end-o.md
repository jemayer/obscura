---
# obscura-usys
title: Write down the build output convention; align end-of-build warnings
status: todo
type: task
created_at: 2026-12-27T22:49:47Z
updated_at: 2026-12-27T22:49:47Z
---

Build output has an unwritten convention (settled while working on obscura-mahy). Write it down in CONTRIBUTING.md (section "Build output") and make the remaining messages follow it.

Convention (draft):
- Warning: "⚠ " + one-line statement, details on the next line(s) indented two spaces; printed during the build with one empty line before and after. Something is probably wrong; the build carries on.
- Notice: "ℹ " + statement, details indented; at the end of the build. Nothing is wrong, but there is advice to act on (e.g. language fallback).
- Status: plain line, a report of what happened with nothing to do (image cache summary, pruned files, "✓ Built …"). The image cache line stays plain (maintainer agreed), even though it travels as a 'notice' event.
- Error: "✗ Build failed: …"; the build stops.

- [ ] CONTRIBUTING.md: "Build output" section with the table above
- [ ] End-of-build warnings follow it: tag/location slug collision (src/build.ts) and outdated photo slug (src/slugs.ts) get "⚠ " and an indented second line
- [ ] Check the "⚠ Warnings:" heading in the plain reporter, live view and validate still makes sense with per-line ⚠
- [ ] Tests updated; checks green
