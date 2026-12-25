---
# obscura-tnp8
title: 'Check dependencies before tsc: one clear line instead of compile errors'
status: completed
type: feature
priority: normal
created_at: 2026-12-25T00:22:20Z
updated_at: 2026-12-25T00:25:48Z
---

Issue #52: after switching from 0.3.2 to v0.4.0 without `npm install`, `npm run sidecar` failed with 81 TypeScript errors (Cannot find module 'ink' / 'react'). Every npm script compiles first (`tsc && node dist-build/…`), so Obscura's own code never runs and can't say what's wrong.

Add a small plain-JavaScript check that runs before `tsc` in the npm scripts: every package in package.json (dependencies and devDependencies) must be present in node_modules. If any is missing, stop with one line, e.g.

    ✗ Some dependencies are missing (ink, react) — run `npm install` first.

and exit 1. Silent and fast (a few ms) when everything is there.

Scope: the simple presence check only. Not checking installed versions against package-lock.json (more code, rare case). Keep tooling lean.

- [x] Failing test for the check (missing package → message naming it, exit 1; all present → silent, exit 0)
- [x] scripts/check-deps.js (plain JS, no compile step)
- [x] Run it first in the npm scripts that compile (build, build:clean, dev, dev:clean, sidecar, validate, init, migrate, …)
- [x] Docs: troubleshooting line in docs/getting-started.md (or wherever upgrading is described)
- [x] Check by hand: remove a package from node_modules in a scratch copy, run npm run sidecar

## Summary of Changes

- `scripts/check-deps.js` (plain JS, Node built-ins only): every package in dependencies and devDependencies must have `node_modules/<name>/package.json`. Missing ones: `✗ Some dependencies are missing (ink, react) — run `npm install` first.` (five names at most, then "and N more"), exit 1. No node_modules at all: `✗ Dependencies are not installed — run `npm install` first.` Silent otherwise.
- Runs first in every npm script that calls tsc (build, dev, sidecar, validate, init, migrate, recover, typecheck, compile); a test keeps it so for new scripts. Prettier now also checks `scripts/`.
- docs/getting-started.md: why not to skip `npm install` when updating, and the message you get.
- Checked on a scratch copy: without ink and react, `npm run sidecar` prints the one line and exits 1.
