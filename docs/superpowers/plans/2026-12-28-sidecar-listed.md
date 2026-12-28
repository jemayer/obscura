# Sidecar editor: hidden photos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The sidecar editor shows hidden photos (`listed: false`) and toggles them, in the full-screen and the step-by-step editor.

**Architecture:** `listed` becomes a sixth editable value in the shared session (`src/sidecar-session.ts`) and the writer (`src/sidecar-edit.ts`), so pending edits, saving and undo work as for the other fields. The full-screen editor adds a field, a list key, a marker and a wider list; the step-by-step editor adds a menu entry. A new filter `hidden` serves both.

**Tech Stack:** TypeScript strict, Ink (React) for the full-screen editor, @clack/prompts for the step-by-step one, `yaml` documents for writing, Vitest with ink-testing-library.

**Spec:** `docs/superpowers/specs/2026-12-28-sidecar-listed-design.md`

## Global Constraints

- No `any`; readonly types; ESM `.js` imports.
- Hiding writes `listed: false`; showing removes the key. Nothing else in the file changes.
- The editor still needs 80×24; at 80 columns the list stays 30 wide.
- `p` copies only location and tags; *incomplete* is unchanged.
- Prettier only on in-scope files (`src/**/*.{ts,tsx}`, `test/**/*.{ts,tsx}`).
- No commits until the maintainer says so.

## Review Focus

1. A sidecar with an unreadable `listed` (`"false"`, empty, `0`): shown as listed with a note; toggling twice ends with the key removed, not the old text back — and undo after a toggle doesn't crash.
2. A photo hidden and shown again before leaving it: no write at all (net change is nothing), no `●` left.
3. The marker and `●` together on a long title at 80 columns: nothing wraps or shifts the border.
4. `h` while the list is empty (filter matches nothing): no crash, nothing written.
5. Undo of a hide restores the photo as listed and removes the key from the file.

---

### Task 1: `listed` in the session, the writer and the filters

**Files:**
- Modify: `src/sidecar-edit.ts`, `src/sidecar-session.ts`, `src/sidecar-filters.ts`, `src/sidecar-cli.ts` (if it validates `--filter` values)
- Test: `test/sidecar-edit.test.ts`, `test/sidecar-session.test.ts`, `test/sidecar-filters.test.ts`

**Interfaces:**
- Produces:
  - `SidecarSnapshot.listed?: false` and `SidecarSnapshot.listedUnreadable?: string` (the YAML text of an unreadable value, e.g. `"false"`, `''` for empty) — read with `parseListed` from `src/metadata.ts`.
  - `FieldValues.listed: boolean` (true unless the snapshot says `listed: false`).
  - `SidecarEdits.listed?: boolean` — `false` writes `listed: false`, `true` deletes the key.
  - `SidecarFilter` gains `'hidden'`; last in `SIDECAR_FILTERS`; label `'hidden photos'`; `FilterValues.listed: boolean`; `matchesFilter(v, 'hidden')` is `!v.listed`.

- [ ] **Step 1: Failing tests**
  - sidecar-edit: `loadSidecarSnapshot('listed: false\n').listed` is `false`; `'listed: "false"\n'` gives `listed` undefined and `listedUnreadable` `'"false"'`; `'listed:\n'` gives `listedUnreadable` `''`. `writeSidecarEdits` with `{listed:false}` adds `listed: false` and keeps a comment and other keys; with `{listed:true}` removes the key (also an unreadable one).
  - sidecar-session: hide then save then undo → file has no `listed` key, `fieldValues(...).listed` true; hide then show before saving → `hasPending` false; `isComplete` ignores `listed`.
  - sidecar-filters: `'hidden'` is the last filter, labelled `hidden photos`, matches only `listed: false`.
- [ ] **Step 2: Run** `npx vitest run test/sidecar-edit.test.ts test/sidecar-session.test.ts test/sidecar-filters.test.ts` — Expected: the new tests fail.
- [ ] **Step 3: Implement.** In the session, `listed` is handled in `valuesOf`, `withEdits`, `changedEdits`, `previousFor` (previous of a change is the old boolean) and the `FIELDS` list; the saved-snapshot update keeps `listed: false` or drops it, and drops `listedUnreadable` once `listed` was written. `--filter hidden` accepted wherever the CLI checks filter names.
- [ ] **Step 4: Run** the same command — Expected: PASS; then `npm test` green.

### Task 2: The full-screen editor

**Files:**
- Create: `src/tui/listed-field.tsx`
- Modify: `src/tui/sidecar-app.tsx`, `src/tui/photo-list.tsx`, `src/tui/key-bar.tsx`
- Test: `test/tui-components.test.tsx`, `test/tui-sidecar-app.test.tsx`

**Interfaces:**
- Consumes: Task 1's `FieldValues.listed`, `SidecarEdits.listed`, `SidecarSnapshot.listedUnreadable`, filter `'hidden'`.
- Produces:
  - `ListedField({ value: boolean, unreadable?: string, focused, onChange(listed: boolean), onNavigate(to: Navigate) })` — label `Listed`, shows `◂ yes ▸` / `◂ no ▸`; Space/←/→ toggle; Tab/↓ next, Shift-Tab/↑ previous, PgUp/PgDn photo, Esc exit (as LicenseField). With `unreadable` and no change yet: ` (listed: <text> isn't read; any change fixes it)`, dimmed; empty text shown as `listed: with no value`.
  - `PhotoListProps.hidden?: readonly boolean[]` (parallel to `marks`).
  - `listWidth(columns: number): number` exported from `src/tui/photo-list.tsx`: `Math.min(44, Math.max(30, Math.floor(columns / 3)))`.

- [ ] **Step 1: Failing tests**
  - components: ListedField renders `Listed` and `◂ yes ▸`; Space calls `onChange(false)`; → on `no` calls `onChange(true)`; shows the unreadable note. PhotoList with `hidden: [false, true]` renders `⊘` after the second label only; with `⊘` and `●` on a 40-character title at width 30, every line is at most 30 columns. `listWidth(80)` 30, `listWidth(120)` 40, `listWidth(200)` 44.
  - app: `h` on the first photo then ↓ writes `listed: false` to its sidecar and the status line says `Hid <filename>`; `h` twice then ↓ writes nothing; `u` after a hidden save removes the key; `f` reaches `hidden photos` after `missing tags`; with a filter that matches nothing, `h` writes nothing; Tab ×5 reaches the Listed field and Space toggles it.
- [ ] **Step 2: Run** `npx vitest run test/tui-components.test.tsx test/tui-sidecar-app.test.tsx` — Expected: new tests fail.
- [ ] **Step 3: Implement.** `Focus` and `FIELD_ORDER` gain `'listed'` after `'license'`; `FIELDS_RESERVE` grows by 1; `LIST_WIDTH` replaced by `listWidth(columns)` (also for the preview origin); `h` in the list input handler calls `edit({ listed: !values.listed })` and sets the status (`Hid <filename>` / `Showing <filename> again`); list hints gain `{ key: 'h', action: 'hide/show' }` after `p`.
- [ ] **Step 4: Run** the same command — Expected: PASS; `npm test` green.

### Task 3: The step-by-step editor

**Files:**
- Modify: `src/sidecar-plain.ts`
- Test: `test/sidecar-plain.test.ts`, `test/sidecar-plain-session.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces: `PlainAction` gains `'listed'`; `plainMenuOptions` adds `{ value: 'listed', label: 'Hide photo' | 'Show photo', hint: 'listed' | 'hidden' }` after the license entry.

- [ ] **Step 1: Failing tests** — `plainMenuOptions` for a listed photo has `Hide photo` (hint `listed`), for a hidden one `Show photo` (hint `hidden`); `filterOptions` ends with `Hidden photos (n)`; a scripted session choosing `listed` then quitting writes `listed: false` and reports one change.
- [ ] **Step 2: Run** `npx vitest run test/sidecar-plain.test.ts test/sidecar-plain-session.test.ts` — Expected: new tests fail.
- [ ] **Step 3: Implement** — choosing the entry toggles and saves at once through the existing `savePhoto`, no further question.
- [ ] **Step 4: Run** the same command — Expected: PASS; `npm test` green.

### Task 4: Docs and the ticket

**Files:**
- Modify: `docs/sidecar-editor.md` (screen sketch with `Listed`, the `⊘` mark, the list width, a "### Listed" section under Editing fields, the `hidden photos` filter and `--filter hidden`, `h` in the key reference, the step-by-step entry), `docs/content-model.md` (drop "The sidecar editor doesn't edit it yet"; say it does), `docs/cli.md` if it lists `--filter` values, `.beans/obscura-ss7b--*.md` (check items).

- [ ] **Step 1:** Update the docs; `grep -rn "doesn't edit it yet\|filter incomplete" docs` shows no stale text.
- [ ] **Step 2:** `npm run typecheck && npm run lint && npm run format:check && npm test` — Expected: exit 0.
