# Shortcode File Names Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Photo shortcodes and `hero_image` accept the photo's file name (any case, underscores, with or without extension).

**Architecture:** `SlugIndex.resolve` normalises the photo part of the reference with `slugify` (after dropping a known photo extension) before its existing lookups.

**Tech Stack:** TypeScript (strict, ESM), Vitest.

**Spec:** docs/superpowers/specs/2026-12-26-shortcode-file-names-design.md

## Global Constraints

- Hard errors stay: "Photo not found" and "Ambiguous photo slug", quoting what the user wrote.
- Existing slugs and outdated (legacy) slugs keep resolving, with the outdated-slug warning unchanged.
- Commits only when the maintainer says so (CLAUDE.local.md).

## Review Focus

1. An outdated slug (`city/kln`) still resolves with its warning.
2. A file name with umlauts (`"Köln Dom.jpg"`) resolves to `koeln-dom`.
3. A name with a non-photo dot (`"v1.2"`) is not cut at the dot.
4. Upper-case extension (`.JPG`) is dropped.
5. A build with a shortcode written as the file name renders the photo card.

---

### Task 1: Normalise references in `SlugIndex.resolve`

**Files:**

- Modify: `src/slugs.ts` (`resolve`), `docs/content-model.md` (Photo Shortcode), `.beans/obscura-zvsy--*.md`
- Test: `test/slugs.test.ts`, `test/markdown.test.ts` (or the existing shortcode test file)

- [ ] **Step 1: Write the failing tests** in `test/slugs.test.ts`, `describe('SlugIndex — file names in references (obscura-zvsy)')`, index with `usa/L1005554.jpg`, `usa/LIMG_8634.jpg`, `city/Köln Dom.jpg`, `a/IMG_0001.jpg`, `b/IMG_0001.jpg`, `g/v1.2 draft.jpg`:
  - `resolve('usa/L1005554')` → `'usa/l1005554'`; `resolve('usa/LIMG_8634')`, `resolve('usa/LIMG_8634.jpg')`, `resolve('usa/LIMG_8634.JPG')`, `resolve('LIMG_8634')` → `'usa/limg-8634'`.
  - `resolve('Köln Dom.jpg')` → `'city/koeln-dom'`; `resolve('g/v1.2 draft')` → `'g/v12-draft'`.
  - `resolve('IMG_9999')` throws `Photo not found: "IMG_9999"`; `resolve('IMG_0001')` throws `/Ambiguous photo slug "IMG_0001"/`.
  - Outdated slug: `resolve('city/kln-dom')` still resolves to `'city/koeln-dom'` and is reported by `outdatedSlugWarnings()`.
- [ ] **Step 2: Run, watch them fail.** `npx vitest run test/slugs.test.ts` — Expected: FAIL with "Photo not found".
- [ ] **Step 3: Implement** in `resolve(slug)`: split at the last `/`; photo part → drop the extension if `isPhotoFile` (src/sidecar.ts), then `slugify`; gallery part unchanged. Look up with the normalised key; error messages keep the original `slug`.
- [ ] **Step 4: Run, watch them pass.** Same command — Expected: PASS.
- [ ] **Step 5: Shortcode test**: a markdown/shortcode test (existing file that tests `{{< photo >}}`) with `"usa/LIMG_8634.jpg"` renders the card for `usa/limg-8634`. Watch it fail with the Step 3 change reverted, pass with it.
- [ ] **Step 6: Docs.** content-model.md Photo Shortcode: one example and one sentence: the file name works too (`"street/IMG_1234.jpg"`, any case, with or without extension).
- [ ] **Step 7: Full checks.** `npm run typecheck && npm run lint && npm run format:check && npm test` — Expected: green.
- [ ] **Step 8: Ticket.** Tick obscura-zvsy, Summary of Changes, completed. No commit.
