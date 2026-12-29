# Footer Version Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** The built-in themes' footers show the Obscura version and patch level instead of the build time.

**Architecture:** `src/obscura-version.ts` reads `package.json` and asks git; `createRenderingEngine` exposes the result as template globals; the three `base.html` footers print it.

**Tech Stack:** TypeScript, `node:child_process`, Nunjucks, Vitest. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-29-footer-version-design.md`

## Global Constraints

- Format: `<version>` or `<version>+<count> (<short hash>)`.
- Git problems never fail the build and print nothing.
- The generator tag doesn't change.

## Review Focus

- Fork that merged upstream and commits `site/`: upstream's hash and count.
- Obscura folder inside another repository that has the same tag: plain version.
- Shallow clone that has the tag: plain version.
- `GIT_DIR` set by a surrounding git hook: ignored.
- Rewritten history, tag not an ancestor: plain version.

### Task 1: Version and patch level

**Files:** Create `src/obscura-version.ts`, `test/obscura-version.test.ts`; modify `src/rendering.ts`, `test/recover/rendering-globals.test.ts`

**Interfaces:** Produces `obscuraVersion(root: string): ObscuraVersion` with `{ readonly version: string; readonly full: string }`, and the global `obscura_version_full`.

- [x] Write failing tests, each in a temporary git repository: on the tag; after it; only `site/` commits; the five Review Focus cases; without git; without the tag
- [x] Implement with `git rev-list` (plumbing, so user config can't change the output); see the tests pass

### Task 2: Footers and docs

**Files:** Modify `themes/{editorial,kiezkicker,newspaper}/templates/base.html`, `test/theme-contract.test.ts`, `docs/theming.md`, `docs/releasing.md`

- [x] Failing contract test: every page's footer contains `Obscura <full>.` and no build timestamp
- [x] Print `obscura_version_full` in the three footers; see the test pass
- [x] Docs: the new global; in `releasing.md`, step 4, the footer has no timestamp and its version differs between the builds
- [x] `verify` skill, all themes; commit with the ticket
