---
# obscura-rh3b
title: Print errors bold and red
status: completed
type: bug
priority: normal
created_at: 2026-12-28T22:22:31Z
updated_at: 2026-12-28T22:30:15Z
---

In the live view of a build, warnings are yellow, but a failed build prints its error without any formatting. The same goes for the errors of dev, validate, init, migrate, recover and sidecar.

## Todo
- [x] Errors bold and red in every command, from one place
- [x] No colour codes in files, pipes and CI logs, or with NO_COLOR
- [x] Tests and docs

## Summary of Changes

All commands print through `terminalOutput` (`src/terminal/output.ts`), which makes errors bold and red with Node's `styleText`. `scripts/check-deps.js` does the same on its own, because it runs before anything is compiled. Error messages while saving in the plain sidecar flow go through its own log and are unchanged.

Warnings are bold and yellow in the same way, also in the live view and in the sidecar editor's warning block (before: yellow only, and no colour in `dev` and `validate`).

The last line of a successful `dev` build, rebuild and `validate` is green, as in the live view, also in the plain build output (`printSuccess()`). Notices, status lines and the `✓` lines of `validate` stay plain on purpose, so that they don't compete with warnings and errors.
