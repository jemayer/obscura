# Sidecar Number Values Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Numeric or blank camera, lens, shutter speed and license values in a sidecar never break the build.

**Architecture:** `mergeMetadata` in `src/metadata.ts` passes these four fields through the existing `text()` helper; `nonEmpty` also treats whitespace-only values as missing.

**Tech Stack:** TypeScript (strict, ESM), Vitest.

**Spec:** docs/superpowers/specs/2026-12-26-sidecar-number-values-design.md

## Global Constraints

- No warnings, no new output.
- Values keep their text as written (no trimming of non-blank values).
- Commits only when the maintainer says so (CLAUDE.local.md).

## Review Focus

1. A whole build with `lens: 50` and `camera: 5` in a sidecar succeeds and shows "50".
2. `lens: "   "` with an EXIF lens: the EXIF lens is used.
3. `license: "  "`: the site default applies.
4. `shutter_speed: 2` (number): shown as "2", no crash in the theme.
5. A non-scalar value (`lens: [a, b]` or `camera: {x: 1}`): treated as missing, no crash.

---

### Task 1: Number and blank values in the merge

**Files:**

- Modify: `src/metadata.ts` (`RawSidecar` fields `camera`, `lens`, `shutter_speed`, `license` become `unknown`; `nonEmpty`; `mergeMetadata`), `docs/content-model.md:33`, `.beans/obscura-m1r2--*.md`
- Test: `test/metadata.test.ts` (c51x describe block)

- [ ] **Step 1: Write the failing tests** in the c51x block:
  - `it('arrive as text for camera, lens, shutter speed and license')`: `mergeMetadata({}, { camera: 5, lens: 50, shutter_speed: 2, license: 4 })` → camera `'5'`, lens `'50'`, shutter_speed `'2'`, license `'4'`.
  - `it('count blank values as missing')`: `mergeMetadata({ camera: 'EXIF Cam', lens: 'EXIF Lens' }, { camera: '  ', lens: '   ', license: ' ', photographer: ' ', shutter_speed: ' ' }, 'CC-BY-4.0', 'Site Owner')` → camera `'EXIF Cam'`, lens `'EXIF Lens'`, license `'CC-BY-4.0'`, photographer `'Site Owner'`, shutter_speed undefined.
  - `it('ignores lists and maps')`: `mergeMetadata({}, { lens: ['a', 'b'], camera: { x: 1 } })` → camera and lens undefined.
  - In the existing "in a build" fixture, also replace the sidecar's lens line with `lens: 50` (add one if the fixture has none) and assert the build succeeds.

- [ ] **Step 2: Run and watch them fail**

Run: `npx vitest run test/metadata.test.ts`
Expected: FAIL (`lens.replace is not a function` / wrong values); TypeScript may flag the number literals until Step 3.

- [ ] **Step 3: Implement.** `RawSidecar`: the four fields `unknown`. `nonEmpty`: `undefined` when `value.trim() === ''`. In `mergeMetadata`: `nonEmpty(text(sidecar.camera))`, same for lens, shutter_speed, license.

- [ ] **Step 4: Run and watch them pass**

Run: `npx vitest run test/metadata.test.ts`
Expected: PASS.

- [ ] **Step 5: Docs.** `docs/content-model.md:33`: "A title, caption, place, photographer, camera, lens, shutter speed, license or tag that YAML reads as a number is used as text: `title: 1984`, `lens: 50` and `tags: [2024]` work without quotes."

- [ ] **Step 6: Full checks**

Run: `npm run typecheck && npm run lint && npm run format:check && npm test`
Expected: all green.

- [ ] **Step 7: Ticket.** Tick obscura-m1r2's todos (the "decide" item: numbers become text, maintainer choice; "other text fields": already handled by c51x, the editor's blank display is out of scope), add "## Summary of Changes", set completed. No commit.
