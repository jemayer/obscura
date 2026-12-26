# EXIF warnings count the sidecar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A photo is warned about for incomplete EXIF only when date, camera or lens is still missing after its sidecar is merged in.

**Architecture:** A pure function in `src/exif.ts` decides the warning from the file's EXIF warning and the merged metadata. Gallery loading calls it after `loadAndMergeMetadata`. Sidecar generation stops reporting EXIF warnings.

**Tech Stack:** TypeScript (strict, ESM), Vitest, sharp for fixture images.

**Spec:** docs/superpowers/specs/2026-12-26-exif-warning-sidecar-design.md

## Global Constraints

- Issue strings unchanged: `no date`, `no camera info`, `no lens info`, `no EXIF data`, `corrupt EXIF`.
- Summary line, list format and tip text in `src/exif.ts` unchanged.
- No extra file reads in gallery loading.
- Commits only when the maintainer says so (CLAUDE.local.md); leave work uncommitted.

## Review Focus

1. A file with no EXIF and a sidecar filling only some fields: still warned, with its `no EXIF data` label.
2. A file with corrupt EXIF and a full sidecar: no warning.
3. A photo warned twice (sidecar step and gallery step) after a fresh sidecar is written.
4. Blank sidecar values (`lens: ""`): count as missing (the merge treats them as unset).
5. The example site: `npm run init && npm run build` shows no EXIF warning line for `sample-02`.

---

### Task 1: Decide the warning after the merge

**Files:**

- Modify: `src/exif.ts` (new exported function), `src/gallery.ts:38-48`
- Test: `test/exif.test.ts`, `test/gallery.test.ts`

**Interfaces:**

- Produces: `export function exifWarningAfterMerge(filePath: string, fileWarning: ExifWarning | undefined, metadata: Pick<PhotoMetadata, 'date' | 'camera' | 'lens'>): ExifWarning | undefined` in `src/exif.ts`.

- [ ] **Step 1: Write the failing unit tests** in `test/exif.test.ts`, `describe('exifWarningAfterMerge')`:
  - `'drops the warning when the sidecar fills the lens'`: fileWarning `{filePath:'a.jpg', issues:['no lens info']}`, metadata with date, camera, lens → `undefined`.
  - `'lists what is still missing after the merge'`: fileWarning `['no date','no camera info','no lens info']`, metadata `{ camera: 'X' }` → `{ filePath: 'a.jpg', issues: ['no date', 'no lens info'] }`.
  - `'keeps the no EXIF data label while anything is missing'`: fileWarning `['no EXIF data']`, metadata `{ date }` → `{ filePath: 'a.jpg', issues: ['no EXIF data'] }`.
  - `'drops a corrupt EXIF warning once the sidecar fills everything'`: fileWarning `['corrupt EXIF']`, full metadata → `undefined`.
  - `'gives no warning for a complete file'`: fileWarning `undefined`, full metadata → `undefined`.

- [ ] **Step 2: Run and watch them fail**

Run: `npx vitest run test/exif.test.ts`
Expected: FAIL, `exifWarningAfterMerge` is not a function / not exported.

- [ ] **Step 3: Implement `exifWarningAfterMerge`** in `src/exif.ts`. Missing fields in the order date, camera, lens with the existing strings. None missing → `undefined`. Otherwise, if `fileWarning` holds `no EXIF data` or `corrupt EXIF`, return `fileWarning`; else `{ filePath, issues: missing }`.

- [ ] **Step 4: Run and watch them pass**

Run: `npx vitest run test/exif.test.ts`
Expected: PASS.

- [ ] **Step 5: Write the failing gallery test** in `test/gallery.test.ts`: a gallery photo written with sharp without EXIF, plus a sidecar with `date`, `camera` and `lens`, is not in `warnings`; a neighbour without EXIF and with a sidecar lacking `lens` is, with `['no EXIF data']`. Adjust the existing `toHaveLength(4)` count only if the fixture change requires it, with a comment.

- [ ] **Step 6: Run and watch it fail**

Run: `npx vitest run test/gallery.test.ts`
Expected: FAIL, the fully filled photo is still warned about.

- [ ] **Step 7: Use it in `loadPhotosForGallery`**: push `exifWarningAfterMerge(sourcePath, exifResult.warning, metadata)` when defined, after `loadAndMergeMetadata`; remove the push before it.

- [ ] **Step 8: Run and watch it pass**

Run: `npx vitest run test/exif.test.ts test/gallery.test.ts`
Expected: PASS.

### Task 2: One source of EXIF warnings, docs, ticket

**Files:**

- Modify: `src/sidecar.ts:84-137` (drop `warnings` from the result and the EXIF warning push), `src/build.ts:126-130`, `docs/cli.md:41,55`, `.beans/obscura-rb31--*.md`
- Test: `test/build-exif-warnings.test.ts`

**Interfaces:**

- Consumes: `exifWarningAfterMerge` via gallery loading (Task 1).
- Produces: `GenerateSidecarsResult` without `warnings`.

- [ ] **Step 1: Write the failing build test** in `test/build-exif-warnings.test.ts`: in `beforeAll`, add `filled.jpg` without EXIF and a sidecar `filled.yaml` with `title`, `date: 2024-05-01`, `camera: Test Cam`, `lens: Test Lens`. New `it('leaves out a photo whose sidecar fills date, camera and lens')`: no entry in `result.exifWarnings` for that path. The existing "reports a photo once" test stays.

- [ ] **Step 2: Run and watch it fail**

Run: `npx vitest run test/build-exif-warnings.test.ts`
Expected: FAIL, the sidecar step does not apply here (sidecar exists), so if it passes already after Task 1, note it in the ledger and keep the test as a guard.

- [ ] **Step 3: Remove EXIF warnings from sidecar generation** (`GenerateSidecarsResult.warnings`, the push in `generateSidecars`, the collection in `generateAllSidecars`, the push in `build.ts`). `readExif` is still called there for the template data.

- [ ] **Step 4: Docs.** `docs/cli.md` line 41: "(no camera, lens or date in the file or its sidecar)"; under `--with-warnings` add one sentence: a photo drops off the list once its sidecar fills the missing fields.

- [ ] **Step 5: Full checks**

Run: `npm run typecheck && npm run lint && npm run format:check && npm test`
Expected: all green.

- [ ] **Step 6: Example site check** in the scratch copy: `npm run init && npm run build` no longer warns about `sample-02`; with `-- --with-warnings`, any photo still listed really lacks the field in both file and sidecar.

- [ ] **Step 7: Ticket.** Tick obscura-rb31's todos, add "## Summary of Changes", set completed. No commit.
