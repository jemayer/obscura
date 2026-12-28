# Unlisted galleries in the sidecar editor, and `allow_config_edits` — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The sidecar editor's gallery question shows unlisted galleries and hidden-photo counts, and **h** toggles a gallery's `listed` in `galleries.yaml`, guarded by `allow_config_edits` in `site.yaml` and backed up once per session.

**Architecture:** A new module `src/config-edit.ts` is the one place that writes below `site/config/`: it parses the switch, makes backups and toggles a gallery with a `yaml` document (comments survive). `config.ts` reads the switch and reports an unreadable value as a warning (build, dev, validate). The Ink picker gets a marker column, hidden counts and an `onToggle` callback; the app owns state and status; the step-by-step editor gets a menu entry. `EditorResult` reports gallery changes so `--build` rebuilds.

**Tech Stack:** TypeScript strict, ESM, `yaml` (`parseDocument`), Ink + ink-testing-library, @clack/prompts, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-28-gallery-toggle-design.md`

## Global Constraints

- No `any`; readonly types; `.js` extensions in imports.
- Unlist writes `listed: false` into the gallery's entry; list again deletes the `listed` key. Nothing else in `galleries.yaml` changes (comments, order, quoting, other keys).
- `allow_config_edits`: missing key or `true` → on; `false` → off; any other value, and a non-empty `site.yaml` that isn't a mapping → off **plus warning**. Empty `site.yaml` → on.
- Warning text: `site/config/site.yaml: allow_config_edits must be true or false, so tools won't change your configuration.` Detail: `Write allow_config_edits: true or false, without quotes.`
- Backups: `site/config/.backups/<name>-YYYYMMDD-HHMMSS.yaml` (local time), once per file per session, keep newest **7** per file; touch only files matching `^<name>-\d{8}-\d{6}\.yaml$`. No write when the backup fails.
- Status texts (exact):
  - `Unlisted <Title>: no longer on the gallery overview.`
  - `Listed <Title> again.`
  - first write of the session appends ` · backup in site/config/.backups/`
  - `Could not change galleries.yaml: <reason>`
  - `Choose one gallery to hide or show it.`
  - off: `Changing galleries.yaml is turned off (allow_config_edits in site.yaml).`
  - unreadable: `allow_config_edits in site.yaml must be true or false; until then, configuration changes are off.`
  - no list: `galleries.yaml has no galleries list to change.`
- Marker `⊘`; key bar entry `h hide/show`; `· N hidden` only for N > 0.
- `init`, `migrate`, `recover` are not changed.
- Prettier only on in-scope files (`src/**/*.{ts,tsx}`, `test/**/*.{ts,tsx}`); never on Markdown or YAML.
- **No commits until the maintainer says so.** Leave every task's changes uncommitted; the "checkpoint" step of each task only runs the checks.

## Review Focus

1. A `galleries.yaml` with comments between entries and a quoted title: after unlist + list again, the file is byte-identical to the original (Task 2 pins it).
2. A press on h after another process already unlisted the same gallery: writes `listed: false` again (no flip back) and shows unlisted (Task 2 + Task 4).
3. `.backups/` holding 8 old backups, one unrelated file (`notes.txt`) and a backup of another file (`site-20261201-000000.yaml`): after a new galleries backup, exactly 7 `galleries-*` remain, the other two untouched (Task 2).
4. `allow_config_edits: "true"` (quoted): off with warning — a string is not the boolean (Task 1).
5. Toggling a gallery twice in one session: the net change is nothing, so `--build` doesn't rebuild for it and the summary names no gallery (Task 4).

---

### Task 1: The switch — parsing, `SiteConfig`, warnings in build and validate

**Files:**
- Create: `src/config-edit.ts`
- Modify: `src/types.ts` (`SiteConfig`), `src/config.ts` (`DEFAULT_SITE_CONFIG`, `RawSiteConfig`, `LoadedSiteConfig`, `loadSiteConfigWithNotices`), `src/build.ts` (config stage), `src/validate-content.ts`
- Test: `test/config-edit.test.ts` (new), `test/validate-content.test.ts`, `test/build.test.ts`

**Interfaces:**
- Produces:
  - `export type ConfigEditsSetting = 'on' | 'off' | 'unreadable';`
  - `export function parseAllowConfigEdits(siteYaml: unknown): ConfigEditsSetting` — `siteYaml` is the whole parsed file. `null`/`undefined` (empty file) → `'on'`; non-object or array → `'unreadable'`; key missing or `true` → `'on'`; `false` → `'off'`; else `'unreadable'`.
  - `export function allowConfigEditsWarning(): Message` — the exact text from Global Constraints, `kind: 'warning'`.
  - `SiteConfig.allow_config_edits: boolean` (`setting === 'on'`).
  - `LoadedSiteConfig` gains `readonly warnings: readonly Message[]` and `readonly configEdits: ConfigEditsSetting`.

- [ ] **Step 1: Write the failing tests** in `test/config-edit.test.ts`:
  - `parseAllowConfigEdits`: `undefined`→on, `null`→on, `{}`→on, `{allow_config_edits: true}`→on, `{…: false}`→off, each of `'no'`, `'false'`, `'true'`, `0`, `1`, `null` (key present, empty) →unreadable, `[1,2]`→unreadable, `'text'`→unreadable.
  - `renderMessage(allowConfigEditsWarning())` equals `'⚠ site/config/site.yaml: allow_config_edits must be true or false, so tools won\'t change your configuration.\n  Write allow_config_edits: true or false, without quotes.'`
  - `loadSiteConfigWithNotices` on a temp project (write `site/config/site.yaml`): `allow_config_edits: no` → `config.allow_config_edits === false`, `configEdits === 'unreadable'`, `warnings` has the warning; file `- a\n- b\n` → same; empty file → `allow_config_edits === true`, no warnings; no key → true.
  - `validate-content.test.ts`: a site with `allow_config_edits: 0` prints the warning line.
  - `build.test.ts`: a build of a site with `allow_config_edits: "false"` emits a `message` event whose text starts `site/config/site.yaml: allow_config_edits` (follow the file's existing message-event pattern).
- [ ] **Step 2: Run** `npx vitest run test/config-edit.test.ts test/validate-content.test.ts test/build.test.ts` — Expected: FAIL (module/exports missing).
- [ ] **Step 3: Implement.** `parseAllowConfigEdits` and the warning in `src/config-edit.ts`. In `loadSiteConfigWithNotices`: compute the setting from `raw` before the `isSiteConfig` early return (that return now also carries the setting, `allow_config_edits` and warnings; an empty file stays on). `DEFAULT_SITE_CONFIG.allow_config_edits = true`. `build.ts` emits `loaded.warnings` as `message` events next to the image-config warnings; `validate-content.ts` switches to `loadSiteConfigWithNotices` and pushes `loaded.warnings`.
- [ ] **Step 4: Run** the same command — Expected: PASS. Then `npm run typecheck` — Expected: no errors (fix other `SiteConfig` literals in tests if any).
- [ ] **Step 5: Checkpoint** (no commit): `npm test` green.

### Task 2: Writing — toggle, backups, the guard

**Files:**
- Modify: `src/config-edit.ts`
- Test: `test/config-edit.test.ts`

**Interfaces:**
- Consumes: `ConfigEditsSetting` (Task 1).
- Produces:
  - `export const BACKUP_KEEP = 7;`
  - `export async function backupConfigFile(filePath: string, now: Date): Promise<string>` — copies to `<dir of file>/.backups/<name>-<stamp>.yaml` (creates the folder), prunes to `BACKUP_KEEP`, returns the backup path. Same-second name collision: overwrite.
  - `export async function setGalleryListed(galleriesPath: string, slug: string, listed: boolean): Promise<void>` — `parseDocument`, find the **first** item in the `galleries` sequence whose `slug` equals `slug`; `listed === false` → set `listed: false`, `true` → delete `listed`. Throws `Error('galleries.yaml has no galleries list')` / `Error('no gallery "<slug>" in galleries.yaml')`.
  - ```ts
    export interface GalleryToggle {
      /** Status text why h can't toggle; undefined when it can. */
      readonly blocked: string | undefined;
      /** Shown when the editor starts: the unreadable-setting text, else undefined. */
      readonly startupWarning: string | undefined;
      /** Backs up once per session, then writes. Resolves true when this call made the backup. Rejects when blocked. */
      readonly setListed: (slug: string, listed: boolean) => Promise<boolean>;
    }
    export function createGalleryToggle(options: {
      readonly projectDir: string;
      readonly setting: ConfigEditsSetting;
      readonly hasGalleryList: boolean;
      readonly now?: () => Date;
    }): GalleryToggle;
    ```
    `blocked` precedence: setting `'off'` → off text; `'unreadable'` → unreadable text; `!hasGalleryList` → no-list text. `startupWarning` is the unreadable text only when `setting === 'unreadable'`. `setListed` checks `blocked` first (this is the guard every writer goes through; the ADR in Task 6 names it).

- [ ] **Step 1: Write the failing tests:**
  - `setGalleryListed`: fixture `galleries.yaml` with a header comment, a comment between entries, a quoted title and a `layout:` key; unlist `street` → `parse` gives `listed: false` for street only and the comments are still in the text; then list `street` again → file equals the original byte for byte.
  - Unreadable `listed: 0` + unlist → `listed: false`; + list → key gone.
  - Duplicate slug: only the first entry changes.
  - Already `listed: false` on disk + `setGalleryListed(…, false)` → still `listed: false` (no flip).
  - Missing list (`galleries.yaml` = `# nothing\n`) → rejects with the no-list message.
  - `backupConfigFile` with `now = new Date(2026, 11, 28, 16, 30, 12)` → `.backups/galleries-20261228-163012.yaml` with the original content.
  - Pruning: pre-create 8 `galleries-2026120N-000000.yaml`, `notes.txt`, `site-20261201-000000.yaml`; after a backup, 7 `galleries-*` remain (the newest ones, incl. the new one), the other two exist.
  - `createGalleryToggle`: two `setListed` calls → one backup file, first resolves `true`, second `false`; setting `'off'` → `blocked` is the off text, `setListed` rejects and the file and `.backups/` are untouched; `'unreadable'` → `startupWarning` set; `hasGalleryList: false` → no-list text.
  - Backup failure (make `.backups` a file, not a folder) → `setListed` rejects and `galleries.yaml` is unchanged.
- [ ] **Step 2: Run** `npx vitest run test/config-edit.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** as in Interfaces. Pruning: list `.backups/`, keep names matching `^<name>-\d{8}-\d{6}\.yaml$`, sort descending, delete from index 7 on.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Checkpoint:** `npm test`, `npm run lint`.

### Task 3: The picker — marker column, hidden counts, h

**Files:**
- Modify: `src/sidecar-filters.ts` (`GalleryCount`, `galleryCounts`), `src/tui/gallery-picker.tsx`, `src/tui/key-bar.tsx`
- Test: `test/sidecar-filters.test.ts`, `test/tui-components.test.tsx` (`describe('GalleryPicker')`)

**Interfaces:**
- Produces:
  - `GalleryCount` gains `readonly hidden: number` (targets with `currentValues.listed === false`).
  - `GalleryPickerProps` gains `readonly onToggle?: (slugs: readonly string[]) => void` (h calls it with the selected option's slugs; absent → h does nothing), `readonly showToggleKey?: boolean`, `readonly status?: string` (a line under the list, above the key bar), `readonly onInput?: () => void` (called on every key before handling it). Unlisted state comes from `galleries[i].listed`.
  - Key bar context `'pickerToggle'`: `↑↓ choose · Enter start · h hide/show · q quit`.

- [ ] **Step 1: Write the failing tests:**
  - `galleryCounts` counts `hidden`.
  - Picker with `Street` (listed), `Post Assets` (unlisted), `Landscapes` (2 hidden): the `⊘` is at the same column in every row that has one, and the `photos` word starts at the same column in all rows including "All galleries" (assert with `indexOf` on the frame lines); `Post Assets` row contains `⊘`, `Street` row doesn't; `Landscapes` row ends with `complete · 2 hidden`; "All galleries" row shows `· 2 hidden` and no `⊘`.
  - `h` calls `onToggle` with `['post-assets']` when that row is selected; on "All galleries", with all slugs.
  - `showToggleKey` → frame contains `h hide/show`; without → doesn't.
  - `status="Listed Street again."` appears in the frame.
- [ ] **Step 2: Run** `npx vitest run test/sidecar-filters.test.ts test/tui-components.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement.** Row: `▸ ` + padded name + `'   '` + (`⊘` or space) + then the count as today; dim the name when unlisted and not selected. Fix the `{ photos: 0, incomplete: 0 }` defaults to include `hidden: 0`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Checkpoint:** `npm test`, `npm run lint`.

### Task 4: The app — toggling, status, result, `--build`

**Files:**
- Modify: `src/tui/sidecar-app.tsx`, `src/sidecar-flow.ts`
- Test: `test/tui-sidecar-app.test.tsx`, `test/sidecar-flow.test.ts`

**Interfaces:**
- Consumes: `GalleryToggle` (Task 2), picker props (Task 3).
- Produces:
  - `SidecarAppProps.galleryToggle?: GalleryToggle` (absent = no toggling, as in tests that don't pass it).
  - `export interface GalleryChange { readonly title: string; readonly listed: boolean }` in `sidecar-app.tsx`; `EditorResult.galleries?: readonly GalleryChange[]` — net changes only (a gallery toggled back is left out).
  - `runSidecarFlow`: `changed || (result.galleries?.length ?? 0) > 0` decides the rebuild; before it, log `Unlisted <Title>.` / `Listed <Title> again.` per change.

- [ ] **Step 1: Write the failing tests** (app rendered with two galleries and a fake `galleryToggle` whose `setListed` records calls):
  - Picker shows the startup warning when `startupWarning` is set; after one ↓ it's gone.
  - `h` on `Street` (listed): `setListed('street', false)`; status `Unlisted Street: no longer on the gallery overview. · backup in site/config/.backups/` when it resolved `true`; the row now has `⊘`. `h` again: `setListed('street', true)`, status `Listed Street again.` (no backup suffix when it resolved `false`).
  - The fake rejects with `Error('disk full')` → status `Could not change galleries.yaml: disk full`, marker unchanged.
  - `blocked` set → no `h hide/show` in the key bar; `h` shows the `blocked` text and `setListed` isn't called.
  - `h` on "All galleries" → `Choose one gallery to hide or show it.`, no call.
  - State survives `g`: toggle, Enter, `g` → the marker is still there.
  - Quit after unlisting Street → `onExit` result has `galleries: [{ title: 'Street', listed: false }]`; after toggling twice → `galleries: []`.
  - `sidecar-flow.test.ts`: with `--build`, `edit` resolving `{ changed: false, failed: [], galleries: [{ title: 'Street', listed: false }] }` → logs `Unlisted Street.` and builds a second time.
- [ ] **Step 2: Run** `npx vitest run test/tui-sidecar-app.test.tsx test/sidecar-flow.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** Keep `galleries` in state (initial from props); for duplicate slugs, a toggle sets every entry with that slug to the new state. h writes `!shownListed`. Keep the initial listed state per slug in a ref to compute net `GalleryChange`s at exit. Initial status = `galleryToggle?.startupWarning`; `onInput` clears it once.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Checkpoint:** `npm test`, `npm run lint`, `npm run typecheck`.

### Task 5: Step-by-step editor and CLI wiring

**Files:**
- Modify: `src/sidecar-plain.ts`, `src/sidecar-cli.ts`
- Test: `test/sidecar-plain.test.ts`

**Interfaces:**
- Consumes: `GalleryToggle`, `createGalleryToggle`, `isDefaultGalleryConfig`, `LoadedSiteConfig.configEdits`.
- Produces: `runPlainEditor` reads `props.galleryToggle`; gallery question value `'#toggle'` for the entry.

- [ ] **Step 1: Write the failing tests** for an exported pure helper `galleryQuestionOptions(galleries, counts, toggle)` in `sidecar-plain.ts` (the clack loop itself isn't unit-tested today):
  - Unlisted gallery's hint is `⊘ unlisted · 7 photos`; listed: `7 photos`.
  - Last option `{ value: '#toggle', label: 'Hide or show a gallery…' }` present when `toggle` given and not blocked; absent when blocked or no toggle.
  - A second helper `toggleQuestionOptions(galleries, counts)`: hints `listed · 48 photos` / `unlisted · 7 photos`.
- [ ] **Step 2: Run** `npx vitest run test/sidecar-plain.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** In `runPlainEditor`: print `startupWarning` with `p.log.warn` before the first question; loop the gallery question while the answer is `'#toggle'` (ask which, call `setListed(slug, !listed)`, `p.log.success`/`p.log.error` with the status texts, update local state, ask again). `EditorResult.galleries` as in Task 4. In `sidecar-cli.ts`: use `loadSiteConfigWithNotices` and `loadGalleryConfig`; `createGalleryToggle({ projectDir, setting: loaded.configEdits, hasGalleryList: !isDefaultGalleryConfig(galleryConfig) })`; pass it in `shared`.
- [ ] **Step 4: Run** — Expected: PASS. `npm run typecheck`.
- [ ] **Step 5: Wiring check without a terminal:** a test in `test/sidecar-plain.test.ts` (or a small script in the scratchpad) that calls `createGalleryToggle` on a scratch copy of the example site (`cp -c -R examples/default-site/site <scratchpad>/proj/site`) and toggles `post-assets` → `galleries.yaml` and `.backups/` as expected. The interactive run needs a real terminal: offer it to the maintainer in the final report (never against the repo's `site/`).
- [ ] **Step 6: Checkpoint:** `npm test`, `npm run lint`, `npm run format:check`.

### Task 6: ADR, docs, example site

**Files:**
- Create: `docs/adr/ADR-022-config-edits.md`
- Modify: `CLAUDE.md` (Key Conventions), `docs/sidecar-editor.md`, `docs/content-model.md`, `examples/default-site/site/config/site.yaml`, `.beans/obscura-qtes--*.md`
- Test: `test/example-site.test.ts` (runs as is; the example still builds)

- [ ] **Step 1: ADR-022** (structure as ADR-021): decision — `allow_config_edits` protects everything below `site/config/`; every tool that creates, changes or deletes there goes through the guard in `src/config-edit.ts`; unreadable = off; exceptions `init`, `migrate`, `recover` (create only, where nothing exists); backups policy.
- [ ] **Step 2: `CLAUDE.md`** Key Conventions, one line: `- **Config is protected** — any code that writes below site/config/ must check allow_config_edits through src/config-edit.ts (ADR-022).`
- [ ] **Step 3: Docs.** `sidecar-editor.md`: update the "Choosing galleries" screen sketch (marker column, hidden count, key bar), add **h**, backups, the `--plain` entry, the switch with a link; add `h` to the keys table for the gallery question. `content-model.md`: `allow_config_edits` in the Site Configuration reference, new section "Protecting your configuration" (scope, exceptions, unreadable values, backups, `.gitignore` tip).
- [ ] **Step 4: Example `site.yaml`:** the commented block from the spec, under `# --- Configuration changes ---…` (same dash width as the other headings), placed after the image-processing section.
- [ ] **Step 5: Ticket:** tick the todo items in obscura-qtes.
- [ ] **Step 6: Checkpoint:** `npm test` (incl. example-site), `npm run typecheck`, `npm run lint`, `npm run format:check`.

## Final

Whole-branch review, then report to the maintainer with everything uncommitted.
