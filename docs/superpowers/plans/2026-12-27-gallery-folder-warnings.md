# Gallery Folder Warnings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Warn during the build when a photo folder and the gallery entries in `galleries.yaml` don't line up: a folder without an entry, a case mismatch, or an entry without a folder.

**Architecture:** A pure-ish function in a new module `src/gallery-folders.ts` lists the folders in `site/content/photos/` once, matches them to the configured slugs, and returns warning messages. `build()` calls it in the `validate` stage and emits each message as a `warning` build event, so `npm run build`, the live view and `npm run dev` all show it.

**Tech Stack:** TypeScript (strict, ESM), Node `fs/promises`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-27-gallery-folder-warnings-design.md`

## Global Constraints

- Messages are exact (spec), two lines joined by `\n`, the first starting with `⚠ `, the second indented by two spaces (amended after review at the maintainer's request; the reporters also set build-time warnings apart with an empty line before and after):
  - Case 1: `Folder site/content/photos/<name>/ has <n> photos but no gallery configuration.` / `Add an entry to site/config/galleries.yaml (slug: <name>) for the gallery to build.` — `1 photo` when n is 1.
  - Case 2: `Folder <folder>/ and slug "<slug>" in galleries.yaml differ in case.` / `This works on macOS and Windows, on Linux the gallery will stay empty. Rename one so they match.`
  - Case 3: `Gallery "<slug>" in site/config/galleries.yaml has no folder.` / `Create site/content/photos/<slug>/ for its photos, or remove the entry.`
- Warnings only; the build never fails because of them.
- Emitted as `{ type: 'warning', message }` events, not pushed to `result.warnings` (that would print twice in `npm run build` and not at all in dev).
- No `any`; readonly types; `.js` import extensions.
- Repo workflow (CLAUDE.local.md): **no commits** unless the maintainer says so. Steps below end with "leave uncommitted"; work on branch `feat/gallery-folder-warnings` from an up-to-date `main`.
- Ticket: obscura-mahy (update its checklist with the work; commit it with the code when asked).

## Review Focus

1. A gallery folder that is a **symlink** to a directory must count as a folder (no case-3 warning, photos counted) — `stat`, not `Dirent.isDirectory()`.
2. **Unicode normalization**: on macOS a folder `köln` may come back from `readdir` in NFD while the slug is NFC; they must match exactly (no warnings). Compare names after `.normalize('NFC')`.
3. **Files directly in `site/content/photos/`** (`index.md`, `.DS_Store`, a stray `photo.jpg`) are not folders and never warned about.
4. **Missing `site/content/photos/`** must not throw: no case-1/2 warnings, case 3 per entry.
5. **No `galleries.yaml`** (built-in default with `post-assets`): no case-3 warning for `post-assets`.

Each has a test in Task 1 or Task 2. Not tested: `berlin/` and `Berlin/` side by side with slug `berlin` (impossible on the case-insensitive macOS disk the tests run on locally); the exact-first matching step covers it by construction.

---

### Task 1: `galleryFolderWarnings` in `src/gallery-folders.ts`

**Files:**
- Create: `src/gallery-folders.ts`
- Test: `test/gallery-folders.test.ts`

**Interfaces:**
- Consumes: `isPhotoFile(filename: string): boolean` from `src/sidecar.ts` (counts photo files).
- Produces:
  ```ts
  export async function galleryFolderWarnings(
    photosDir: string,
    slugs: readonly string[],
    options?: { readonly checkMissingFolders?: boolean }, // default true
  ): Promise<readonly string[]>;
  ```
  Order: folder warnings (cases 1 and 2) in folder-name order, then case-3 warnings in `slugs` order.

Matching (the one algorithm the signature doesn't determine):
1. Folders = entries of `photosDir` that are directories after following symlinks (`stat`), not starting with `.`. Missing `photosDir` → no folders.
2. Compare names after `.normalize('NFC')`. First pair folders and slugs that are equal exactly; remove both.
3. Among the rest, pair a folder and a slug that are equal after `.toLowerCase()` → case-2 warning (each used once).
4. Remaining folders with ≥ 1 photo file (non-recursive, `isPhotoFile`) → case-1 warning; with 0 → nothing.
5. Remaining slugs → case-3 warning, only if `checkMissingFolders !== false`.

- [ ] **Step 1: Write the failing tests** in `test/gallery-folders.test.ts`. Each test makes its own temp dir (`mkdtemp` under `tmpdir()`, `realpath` it), creates folders and empty files (`writeFile(path, '')` is enough for `isPhotoFile`), and removes it after.

  ```ts
  describe('galleryFolderWarnings', () => {
    it('says nothing when folders and slugs match', ...)
      // folders sample/ (a.jpg), usa/ (b.jpg); slugs ['sample','usa'] → []
    it('warns about a folder with photos but no entry', ...)
      // berlin/ with 12 .jpg files; slugs [] →
      // ['Folder site/content/photos/berlin/ has 12 photos but no gallery configuration.\nAdd an entry to site/config/galleries.yaml (slug: berlin) for the gallery to build.']
    it('says "1 photo" for a single photo', ...)
      // berlin/ with one.jpg → message contains 'has 1 photo but'
    it('ignores empty folders and folders without photo files', ...)
      // empty/ ; notes/ with readme.txt ; slugs [] → []
    it('says nothing about an entry whose folder is still empty', ...)
      // empty/ ; slugs ['empty'] → []
    it('ignores hidden folders and files at the top level', ...)
      // .git/ with x.jpg ; top-level index.md, .DS_Store, stray.jpg ; slugs [] → []
    it('warns once about a case mismatch', ...)
      // Berlin/ with a.jpg ; slugs ['berlin'] →
      // ['Folder Berlin/ and slug "berlin" in galleries.yaml differ in case.\nThis works on macOS and Windows, on Linux the gallery will stay empty. Rename one so they match.']
    it('warns about an entry without a folder', ...)
      // no folders ; slugs ['berlin'] →
      // ['Gallery "berlin" in site/config/galleries.yaml has no folder.\nCreate site/content/photos/berlin/ for its photos, or remove the entry.']
    it('skips entries without folders when checkMissingFolders is false', ...)
      // slugs ['post-assets'], { checkMissingFolders: false } → []
    it('does not throw when the photos folder is missing', ...)
      // photosDir = join(tmp, 'nope') ; slugs ['berlin'] → [case-3 message for berlin]
    it('counts a symlinked folder as a gallery folder', ...)
      // real/ outside photosDir with a.jpg ; symlink photosDir/linked → real ; slugs ['linked'] → []
    it('matches names that differ only in Unicode normalization', ...)
      // folder 'köln'.normalize('NFD') with a.jpg ; slugs ['köln'.normalize('NFC')] → []
    it('lists folder warnings by name, then entries in file order', ...)
      // folders zeta/ (a.jpg), alpha/ (a.jpg) ; slugs ['gone2','gone1'] →
      // messages for alpha, zeta, gone2, gone1 in that order (assert with toMatch on each line 1)
  });
  ```

- [ ] **Step 2: Run to verify they fail**

  Run: `npx vitest run test/gallery-folders.test.ts`
  Expected: FAIL — cannot resolve `../src/gallery-folders.js`.

- [ ] **Step 3: Implement `galleryFolderWarnings`** in `src/gallery-folders.ts` per the matching steps above. Message builders may be small private functions; the text is exactly as in Global Constraints.

- [ ] **Step 4: Run to verify they pass**

  Run: `npx vitest run test/gallery-folders.test.ts`
  Expected: PASS, 13 tests.

- [ ] **Step 5: Leave uncommitted**; tick the ticket item "Function + unit tests".

---

### Task 2: Emit the warnings from the build, docs

**Files:**
- Modify: `src/config.ts` (export a helper next to `DEFAULT_GALLERY_CONFIG`)
- Modify: `src/build.ts` (validate stage, after `validateAllGalleryFormats`)
- Modify: `docs/content-model.md` (Gallery Configuration section, one short paragraph)
- Test: `test/build-events.test.ts`

**Interfaces:**
- Consumes: `galleryFolderWarnings` from Task 1.
- Produces: `export function isDefaultGalleryConfig(config: GalleryConfig): boolean` in `src/config.ts` — true when `loadGalleryConfig` fell back to the built-in default (identity check against `DEFAULT_GALLERY_CONFIG`).

- [ ] **Step 1: Write the failing tests** in `test/build-events.test.ts` (it already builds a copy of `test/fixtures/site`, whose folders and entries match). Add, restoring the fixture afterwards in each test (`rm` the extra folder / write back the original `galleries.yaml`):

  ```ts
  it('emits a warning for a photo folder without a gallery entry', async () => {
    // mkdir photos('stray'); cp test-photo.jpg into it
    const { events } = await collect();
    expect(events).toContainEqual({
      type: 'warning',
      message:
        'Folder site/content/photos/stray/ has 1 photo but no gallery configuration.\n' +
        'Add an entry to site/config/galleries.yaml (slug: stray) for the gallery to build.',
    });
  });

  it('emits no folder warning for post-assets when galleries.yaml is missing', async () => {
    // rm photos('post-assets') recursively and site/config/galleries.yaml; restore both after
    const { events } = await collect();
    expect(
      events.filter((e) => e.type === 'warning' && e.message.includes('has no folder')),
    ).toEqual([]);
  });
  ```

  Also assert in the existing first test, or a new one, that the unchanged fixture emits no warning containing `gallery configuration`, `differ in case` or `has no folder`.

- [ ] **Step 2: Run to verify they fail**

  Run: `npx vitest run test/build-events.test.ts`
  Expected: the "without a gallery entry" test FAILS (no such event); the others pass already.

- [ ] **Step 3: Implement**
  - `isDefaultGalleryConfig` in `src/config.ts`.
  - In `build()`, validate stage, after `validateAllGalleryFormats(...)`:
    `for (const message of await galleryFolderWarnings(photosDir, gallerySlugs, { checkMissingFolders: !isDefaultGalleryConfig(galleryConfig) })) emit({ type: 'warning', message });`
  - `docs/content-model.md`, after the field list under "Gallery Configuration": a short paragraph saying the build warns (and carries on) when a folder with photos has no entry, when a folder and its slug differ only in case, and when an entry has no folder.

- [ ] **Step 4: Run to verify**

  Run: `npx vitest run test/build-events.test.ts test/gallery-folders.test.ts`
  Expected: PASS.

  Then the full gate: `npm run typecheck && npm run lint && npm run format:check && npm test`
  Expected: all green, test count = previous 959 + the new tests.

- [ ] **Step 5: Check by hand in the scratch copy** (never the repo's `site/` or the real site): in `/private/tmp/claude-501/s/853000123407/scratchpad/exproj`, sync `src/`, `npx tsc`, add a folder with one photo and a bogus entry, run `node dist-build/cli.js`, and see both warnings in the output; restore the scratch config afterwards.

- [ ] **Step 6: Leave uncommitted**; tick the remaining ticket items, add `## Summary of Changes`, mark obscura-mahy completed.
