# Build Messages as Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build messages become `Message` data; one renderer adds symbol and indent, one layout adds the empty lines, and every command that shows a build (build, live view, sidecar --build, dev, validate) uses them — dev now shows all warnings.

**Architecture:** New `src/messages.ts` (type, `renderMessage`, `MessageLayout`). Producers return `Message`s; the `notice`/`warning` events merge into one `message` event; `BuildResult.warnings`/`notices` merge into `messages`. The plain reporter and the live view lay out messages through `MessageLayout`; a new `src/reporters/dev.ts` does the same for `npm run dev`.

**Tech Stack:** TypeScript (strict, ESM), Ink (live view), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-28-build-messages-design.md`

## Global Constraints

- No message wording changes. Rendered output stays character for character, with two deliberate exceptions (rulings, record them in the ledger):
  1. The empty line *after* a warning goes to the warn stream everywhere (today, at the end of a build, it was the log stream's empty line before the summary). Terminal output is identical.
  2. `fail()` prints an empty line on the error stream, then the error as one string (`✗ Build failed: a\n  Caused by: b`), instead of `'\n✗ Build failed: a'` and `'  Caused by: b'`; after a line that is already empty it adds no second one.
- Symbols: warning `⚠ ` (`\u26A0`), notice `ℹ `, status none, error `✗ `. Detail lines indented by exactly two spaces.
- Layout rules: warning and error = block (one empty line before unless the last line was empty, one after); notice = one empty line before the first of consecutive notices; status = no empty lines; never two empty lines in a row.
- Streams (plain reporter): warning → warn, error → error, notice/status → log; an empty line goes to the stream of the message it belongs to.
- `site:recover` and `validate`'s checklist lines are untouched.
- No `any`; readonly types; `.js` imports.
- Repo workflow: branch `refactor/build-messages` from up-to-date `main`; **no commits** unless the maintainer says so; ticket obscura-58u6 (commit it with the code when asked; its file is untracked today).

## Review Focus

1. **Two notices in a row** at the end of a build: no empty line between them, one before the first — test in Task 1 (layout) .
2. **`npm run dev` across rebuilds**: a rebuild whose result carries a warning shows it, set apart, with no double empty line after the `⦿ Serving` lines — test in Task 3.
3. **A non-Error thrown** (`fail('boom')`): `✗ Build failed with an unknown error` as today — test in Task 2.
4. **A message without details or with `details: []`** renders as one line, no trailing newline — test in Task 1.
5. **`--with-warnings` EXIF list** keeps its `  - path (issues)` and `  Tip:` lines exactly — existing reporter tests, kept unchanged in Task 2.

---

### Task 1: `src/messages.ts` — type, renderer, layout

**Files:**
- Create: `src/messages.ts`
- Test: `test/messages.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type MessageKind = 'warning' | 'notice' | 'status' | 'error';
  export interface Message {
    readonly kind: MessageKind;
    readonly text: string;
    readonly details?: readonly string[];
  }
  export function renderMessage(message: Message): string;
  export interface LayoutLine { readonly text: string; readonly kind: MessageKind; }
  export class MessageLayout {
    constructor(afterBlank?: boolean);          // default false
    lines(message: Message): readonly LayoutLine[]; // empty lines are text ''
    gap(kind?: MessageKind): readonly LayoutLine[]; // one '' unless the last line was empty; kind default 'status'
    other(text: string): void;                  // a line printed outside the layout (header, stage, summary); text ending in '\n' or '' counts as empty
  }
  ```

- [ ] **Step 1: Write the failing tests** (`describe('renderMessage')`, `describe('MessageLayout')`):
  - `renderMessage({ kind: 'warning', text: 'A', details: ['b', 'c'] })` → `'⚠ A\n  b\n  c'`
  - notice → `'ℹ A'`; status → `'A'`; error with details `['Caused by: b']` → `'✗ A\n  Caused by: b'`
  - `details: []` and no details → single line, no trailing `\n`
  - layout, fresh: `lines(warning)` → `['', '⚠ A', '']` (texts), kinds all `'warning'`
  - two warnings in a row → `['', w1, '', w2, '']` (no double empty line)
  - `other('Header…\n')` then `lines(warning)` → `[w, '']`
  - two notices in a row after a status: `lines(status)`, `lines(n1)`, `lines(n2)` → `['S']`, `['', 'ℹ n1']`, `['ℹ n2']`
  - `gap()` after a warning → `[]`; after a notice → `[{ text: '', kind: 'status' }]`

- [ ] **Step 2: Run** `npx vitest run test/messages.test.ts` — Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `src/messages.ts`. The layout keeps `afterBlank` and the previous message's kind.
- [ ] **Step 4: Run** the same — Expected: PASS.
- [ ] **Step 5: Leave uncommitted**; tick ticket item 1.

---

### Task 2: The pipeline speaks `Message`; plain reporter and live view render it

**Files:**
- Modify: `src/build-events.ts` (event union, doc comment), `src/build.ts` (`BuildResult`, emits), `src/image-cache.ts`, `src/image-processing.ts` (`onWarning: (message: Message) => void`), `src/config.ts` (`imageConfigWarnings`, language notice, `notices`), `src/slugs.ts` (`outdatedSlugWarnings`, `slugCollisionWarning`), `src/gallery-folders.ts`, `src/exif.ts`, `src/reporters/plain.ts`, `src/tui/build-progress.tsx`
- Test: `test/build-events.test.ts`, `test/build-exif-warnings.test.ts`, `test/exif.test.ts`, `test/gallery-folders.test.ts`, `test/image-cache-rename.test.ts`, `test/image-config.test.ts`, `test/image-processing.test.ts`, `test/language.test.ts`, `test/reporters-plain.test.ts`, `test/slugs-build.test.ts`, `test/slugs.test.ts`, `test/tui-build-progress.test.tsx`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - Event: `{ readonly type: 'message'; readonly message: Message }` replaces `notice` and `warning`.
  - `BuildResult.messages: readonly Message[]` (notices first, then end-of-build warnings) replaces `warnings` and `notices`; `exifWarnings` unchanged.
  - `LoadedSiteConfig.notices: readonly Message[]`.
  - `exifSummaryMessage(count: number): Message` and `exifListMessage(warnings: readonly ExifWarning[], projectDir?: string): Message` replace `exifSummaryLine` and `formatExifWarnings`.
  - `imageConfigWarnings(...): readonly Message[]`; `outdatedSlugWarnings(): Message[]`; `slugCollisionWarning(...): Message`; `galleryFolderWarnings(...): Promise<readonly Message[]>`.
  - In `src/reporters/plain.ts`: `resultMessages(result: BuildResult, options?: WarningOptions): readonly Message[]` replaces `warningLines` (result.messages, then the EXIF summary or list). `createPlainReporter` and `summaryLine` keep their signatures.
  - Image cache lines are `status` messages.

Message texts (text / details — wording unchanged, only split at the existing `\n`):
- language: `No language set in site.yaml, falling back to "en" as a default.` / `Add language: (en, de, de-CH, …) to declare the language of your texts.`
- the rest: today's first line without `⚠ ` as `text`, each following line without its two leading spaces as a detail.

- [ ] **Step 1: Update the tests first.**
  - Message-site tests compare `Message` objects instead of strings (e.g. gallery folders: `{ kind: 'warning', text: 'Folder site/content/photos/berlin/ has 12 photos but no gallery configuration.', details: ['Add an entry to site/config/galleries.yaml (slug: berlin) for the gallery to build.'] }`).
  - Event tests: `{ type: 'message', message: { kind: 'status', text: 'Image cache: …' } }`, folder warning as `{ type: 'message', message: { kind: 'warning', … } }`; `result.warnings`/`result.notices` → `result.messages`.
  - Reporter and live-view tests keep their expected **strings**; inputs become messages (`RESULT.messages = [{ kind: 'notice', text: 'No language set' }, { kind: 'warning', text: 'Tags "a" and "A" have the same URL' }]`, events `{ type: 'message', … }`), and `exifSummaryLine(n)` becomes `renderMessage(exifSummaryMessage(n))`. Only change: the stream of the empty line after a warning (Global Constraint 1) and the `fail` lines (Constraint 2):
    `[{ stream: 'error', text: '' }, { stream: 'error', text: '✗ Build failed: a\n  Caused by: b' }]`.
  - Add: `fail('boom')` → `['', '✗ Build failed with an unknown error']` on the error stream.

- [ ] **Step 2: Run** `npm run typecheck` and `npm test` — Expected: type errors and failures in the files above (old types and functions).
- [ ] **Step 3: Implement.** Producers return `Message`s; `build()` emits `{ type: 'message', message }`; the plain reporter and the live view keep one `MessageLayout` each: plain maps kinds to streams, the live view maps warning/error → `warn` tone, notice/status → `info`, and shows an empty line as `' '`. Header, stage lines, pruned lines and summary go through `layout.other()` / `layout.gap()`. Pruned files stay a `pruned` event; the reporters print `formatPrunedImages` lines as status lines (`other`).
- [ ] **Step 4: Run** `npm run typecheck && npm test` — Expected: all green.
- [ ] **Step 5: Leave uncommitted**; tick ticket items 2–5.

---

### Task 3: `npm run dev` through the shared output

**Files:**
- Create: `src/reporters/dev.ts`
- Modify: `src/dev.ts`, `src/dev-server.ts` (`portInUseMessage` returns `Message`)
- Test: `test/reporters-dev.test.ts`, `test/dev-server.test.ts`

**Interfaces:**
- Consumes: Task 1; `resultMessages` from Task 2; `TextOutput` from `src/reporters/plain.ts`.
- Produces:
  ```ts
  export interface DevReporter {
    readonly onEvent: BuildEventSink;
    readonly start: (clean: boolean) => void;              // 'Obscura dev — initial build…\n' / '… clean initial build…\n'
    readonly changed: (path: string) => void;              // '\n↻ Change detected: <path>'
    readonly finish: (result: BuildResult, rebuild: boolean) => void; // messages, gap, '✓ Built N pages in Xms\n' | '✓ Rebuilt N pages in Xms'
    readonly fail: (error: unknown, rebuild: boolean) => void;  // error 'Initial build failed: msg' | 'Rebuild failed: msg'
    readonly error: (message: Message) => void;            // config error, port in use
    readonly log: (line: string) => void;                  // '⦿ Serving at …', 'Watching…'
  }
  export function createDevReporter(out?: TextOutput, options?: WarningOptions): DevReporter;
  ```
  `portInUseMessage(port: number): Message` → `{ kind: 'error', text: 'Port 3000 is already in use. Is another `npm run dev` running?', details: ['Use that one (http://localhost:3000/), or stop it with Ctrl+C in its terminal.'] }`.

- [ ] **Step 1: Write the failing tests** in `test/reporters-dev.test.ts` with a fake `TextOutput`:
  - initial build whose result has a warning and EXIF data: output contains the rendered warning and `renderMessage(exifSummaryMessage(n))`, then `✓ Built 29 pages in 171ms\n`
  - rebuild after `log('⦿ Serving at http://localhost:3000/')`, `log('  Watching for changes… (Ctrl+C to stop)\n')`, `changed('site/x.yaml')`, `finish(resultWithWarning, true)`: the warning appears set apart, no two consecutive empty lines anywhere, last line `✓ Rebuilt 29 pages in 171ms`
  - `fail(new Error('x'), true)` → error stream gets `'✗ Rebuild failed: x'`
  - `test/dev-server.test.ts`: `portInUseMessage(3000)` equals the Message above, and `renderMessage(portInUseMessage(3000))` equals today's two-line string.
- [ ] **Step 2: Run** `npx vitest run test/reporters-dev.test.ts test/dev-server.test.ts` — Expected: FAIL (module missing / string vs object).
- [ ] **Step 3: Implement** `createDevReporter`; switch `src/dev.ts` to it for every line it prints (config error, port, header, builds, serving lines).
- [ ] **Step 4: Run** the same, then `npm run typecheck` — Expected: PASS.
- [ ] **Step 5: Check by hand** in the scratch copy (`/private/tmp/claude-501/s/853000123407/scratchpad/exproj`): sync `src/`, `npx tsc`, start dev on a free port only if 3000 is free (otherwise check the port message), with a tag collision in place; see the warning; stop the process you started.
- [ ] **Step 6: Leave uncommitted**; tick ticket item 5 (dev).

---

### Task 4: `npm run validate`, docs, wrap-up

**Files:**
- Modify: `src/validate.ts`, `CONTRIBUTING.md` (Build Output), `src/build-events.ts` doc comment if not done
- Test: none new (validate has no test harness); checked by hand

**Interfaces:**
- Consumes: `exifListMessage`, `renderMessage`, `MessageLayout`.

- [ ] **Step 1: Implement**: validate collects `Message`s and prints them through a `MessageLayout` (warn stream for warnings) instead of `console.warn('\n' + w)`; checklist lines and the final `✓ All content valid.` / `✗ Validation failed.` stay.
- [ ] **Step 2: CONTRIBUTING.md**: under the Build Output table, replace "Write the warning text with the `⚠ ` and the indent in it; the reporters add the empty lines." with: create a `Message` (`src/messages.ts`) of the right kind, first line as `text`, the rest as `details`; never write symbols, indents or empty lines into the text — `renderMessage` and `MessageLayout` add them.
- [ ] **Step 3: Check by hand** in the scratch copy: `node dist-build/validate.js` with a photo without EXIF shows the list as before.
- [ ] **Step 4: Full gate**: `npm run typecheck && npm run lint && npm run format:check && npm test` — Expected: all green.
- [ ] **Step 5: Leave uncommitted**; tick the remaining ticket items, add `## Summary of Changes`, mark obscura-58u6 completed.
