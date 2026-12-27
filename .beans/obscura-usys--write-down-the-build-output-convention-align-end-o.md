---
# obscura-usys
title: Write down the build output convention; align end-of-build warnings
status: completed
type: task
priority: normal
created_at: 2026-12-27T22:49:47Z
updated_at: 2026-12-27T22:55:57Z
---

Build output has an unwritten convention (settled while working on obscura-mahy). Write it down in CONTRIBUTING.md (section "Build output") and make the remaining messages follow it.

Convention (draft):
- Warning: "⚠ " + one-line statement, details on the next line(s) indented two spaces; printed during the build with one empty line before and after. Something is probably wrong; the build carries on.
- Notice: "ℹ " + statement, details indented; at the end of the build. Nothing is wrong, but there is advice to act on (e.g. language fallback).
- Status: plain line, a report of what happened with nothing to do (image cache summary, pruned files, "✓ Built …"). The image cache line stays plain (maintainer agreed), even though it travels as a 'notice' event.
- Error: "✗ Build failed: …"; the build stops.

- [x] CONTRIBUTING.md: "Build output" section with the table above
- [x] End-of-build warnings follow it: tag/location slug collision (src/build.ts) and outdated photo slug (src/slugs.ts) get "⚠ " and an indented second line
- [x] Check the "⚠ Warnings:" heading in the plain reporter, live view and validate still makes sense with per-line ⚠
- [x] Tests updated; checks green

## Summary of Changes

- `CONTRIBUTING.md`: new "Build Output" section (warning, notice, status, error) with an example, and where warnings go (events vs. result).
- `src/slugs.ts`: outdated-slug warning in the ⚠ + indented format; new `slugCollisionWarning(kind, spellings)` used by `src/build.ts` for tag/location collisions.
- The "⚠ Warnings:" heading is gone (redundant once every warning has its own ⚠): plain reporter, live view and `npm run validate` now print each warning as a block, one empty line apart.
- `docs/cli.md`: heading removed from the example; the paragraph describes the format.
- Tests: exact texts for both messages, reporter and live-view layout. 980 tests green. Checked by hand in a scratch copy: tag collision, EXIF summary, validate.
- Out of scope: `site:recover` writes its warnings to a report file, not the build output.
