---
# obscura-msn7
title: 'Dev server: clear message when port 3000 is already in use'
status: completed
type: bug
priority: normal
created_at: 2026-12-27T21:49:17Z
updated_at: 2026-12-27T21:50:33Z
---

Starting a second `npm run dev` builds the whole site into the same dist/ and .cache/ as the running one, then crashes with an unhandled EADDRINUSE stack trace.

Decision (maintainer): stop early. Claim the port before the initial build; if it's taken, exit with code 1 and a short message telling the user to use the running instance or stop it. No port fallback (two watchers on one project would race on dist/).

- [x] Test: port already taken → in-use, no build
- [x] Claim the port before the initial build in src/dev.ts
- [x] Short message, exit code 1
- [x] Docs (docs/cli.md)
- [x] Checks green

## Summary of Changes

- `src/dev-server.ts`: `claimPort(server, port)` resolves `listening` or `in-use` (EADDRINUSE) instead of an unhandled error event; other listen errors reject. `portInUseMessage(port)` is the two-line message.
- `src/dev.ts`: the static server is created and its port claimed right after the config loads, before the initial build. A taken port prints the message and exits with code 1, without building.
- Tests in `test/dev-server.test.ts` (free port, taken port, message).
- `docs/cli.md`: one paragraph under `npm run dev`.
- Verified end to end in a scratch copy against a real dev server on port 3000: exits in 0.2 s, dist/ untouched.
