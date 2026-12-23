# Sidecar TUI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `npm run sidecar` into a full-screen Ink editor with real image
previews, autosave + undo and slug-aware suggestions, add `sidecar --build`, and
give `npm run build` live progress, with a working step-by-step fallback and
plain output for pipes/CI.

**Architecture:** `build()` stops printing and emits typed `BuildEvent`s to an
optional sink; a plain reporter reproduces today's text, an Ink reporter draws
progress. Editor logic (session state, undo, suggestions, terminal detection,
image encoding) lives in plain `.ts` modules shared by the Ink editor
(`src/tui/*.tsx`) and the clack fallback (`src/sidecar-plain.ts`).
`src/sidecar-cli.ts` parses options, picks the mode and runs the `--build` flow.

**Tech Stack:** TypeScript strict ESM, Node ≥ 22, Ink 8, React 19, @inkjs/ui 2,
@clack/prompts 1.1 (fallback), sharp, yaml, Vitest, ink-testing-library.

**Spec:** `docs/superpowers/specs/2026-12-23-sidecar-tui-design.md`

## Global Constraints

- No `any`; all interfaces `readonly`; data flows forward (state updates return
  new objects). `.js` extensions in imports (also from `.tsx`).
- **Never commit or push.** The maintainer commits only when asked
  (CLAUDE.local.md). Every task ends with checks green and changes left
  uncommitted. Bean `obscura-lt6v` gets its todo items checked off as tasks
  finish.
- New dependencies only: `ink`, `react`, `@inkjs/ui`; dev: `@types/react`,
  `ink-testing-library`. `npm audit` must stay at 0 vulnerabilities.
- Plain output (non-TTY, CI, `dev`) prints exactly today's lines in today's
  order; `docs/cli.md` examples stay true.
- Sidecar writes change only the edited keys; comments and key order stay (via
  `yaml` `parseDocument`, as `writeSidecarEdits` does).
- Tags are written lowercase. Locations keep their capitalisation. A value whose
  slug matches an existing one is written in the existing spelling.
- Full-screen editor needs ≥ 80×24; below that at start → step-by-step mode.
- Real-image protocols only for known terminals (Ghostty, Kitty → `kitty`;
  iTerm2, WezTerm → `iterm`); everything else half blocks or nothing.
- Cell-size query timeout: 150 ms; fallback cell ratio (height ÷ width) 2.0.
- Respect `NO_COLOR` (no colours, no preview).
- CI job names in `.github/workflows/ci.yml` must not change.
- Checks for every task:
  `npm run typecheck && npm run lint && npm run format:check && npm test`.

## Review Focus

1. **Hand-edited sidecars** (comments, unusual key order, a missing or empty
   `.yaml`): saving from the editor must keep comments/order and create nothing
   unexpected. → test in Task 4.
2. **Messy tag input** (`" Street,  street ,StreetPhotography"`): becomes
   lowercase, trimmed, empty pieces dropped, duplicates by slug merged. → test
   in Task 5.
3. **A photo whose preview can't be made** (corrupt or truncated file): the
   editor shows "no preview" and stays usable. → test in Task 8.
4. **Typing `q`, `u`, `p`, `f` inside a text field** types the letter; it must
   not quit, undo, copy or filter. → test in Task 9.
5. **Ctrl+C or quit with unsaved edits on the current photo** saves them before
   exit; resizing below 80×24 mid-session shows a message and recovers when
   enlarged. → tests in Task 9.

---

## File Structure

| File                                                                                                   | Responsibility                                                      |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `src/build-events.ts` (new)                                                                            | `BuildEvent`, `BuildStage`, `BuildEventSink`, `BuildReporter` types |
| `src/reporters/plain.ts` (new)                                                                         | Plain text reporter (today's output)                                |
| `src/tui/build-progress.tsx` (new)                                                                     | Ink live progress + `createLiveReporter`                            |
| `src/build.ts`, `src/image-cache.ts`, `src/image-processing.ts`, `src/config.ts` (modify)              | Emit events instead of `console.*`                                  |
| `src/cli.ts`, `src/dev.ts` (modify)                                                                    | Choose reporter                                                     |
| `src/sidecar-edit.ts` (modify)                                                                         | License removal, snapshot → field values                            |
| `src/sidecar-session.ts` (new)                                                                         | Session state, pending edits, save, undo, net change                |
| `src/suggestions.ts` (new)                                                                             | Pool by slug, ranking, canonical spelling, tag normalising          |
| `src/terminal/capabilities.ts` (new)                                                                   | UI mode, preview kind, cell-size query                              |
| `src/terminal/kitty-diacritics.ts` (new)                                                               | Kitty placeholder row/column diacritics table                       |
| `src/terminal/image.ts` (new)                                                                          | Fitting, Kitty/iTerm2 sequences, half blocks                        |
| `src/tui/*.tsx` (new)                                                                                  | Editor components and `SidecarApp`                                  |
| `src/sidecar-plain.ts` (new)                                                                           | Step-by-step fallback (clack)                                       |
| `src/sidecar-cli.ts` (rewrite)                                                                         | Options, mode choice, `--build` flow                                |
| `docs/adr/ADR-021-ink.md` (new), `docs/cli.md`, `docs/getting-started.md`, `README.md`, `CHANGELOG.md` | Docs                                                                |

---

### Task 1: Ink tooling and ADR-021

**Files:**

- Modify: `package.json`, `tsconfig.json`, `vitest.config.ts`
- Create: `docs/adr/ADR-021-ink.md`, `test/tui-smoke.test.tsx`

**Interfaces:**

- Produces: `.tsx` compiles under `src/` and `test/`, is linted, formatted and
  run by Vitest.

- [ ] **Step 1:** `npm install ink react @inkjs/ui` and
      `npm install -D @types/react ink-testing-library`. Run `npm audit`.
      Expected: `found 0 vulnerabilities`.
- [ ] **Step 2:** `tsconfig.json`: add `"jsx": "react-jsx"`. `vitest.config.ts`
      include: `'test/**/*.test.{ts,tsx}'`, `'themes/*/tests/**/*.test.ts'`.
      `package.json` scripts: `lint` unchanged (directories); `format` and
      `format:check` globs
      `'src/**/*.{ts,tsx}' 'test/**/*.{ts,tsx}' 'themes/*/tests/**/*.ts'`.
      ESLint test override `files` gains `'test/**/*.tsx'`.
- [ ] **Step 3: Write the smoke test** `test/tui-smoke.test.tsx`:
      `render(<Text>obscura</Text>)` from `ink-testing-library`;
      `expect(lastFrame()).toBe('obscura')`.
- [ ] **Step 4:** Run `npx vitest run test/tui-smoke.test.tsx`. Expected: PASS.
      Then the full checks (Global Constraints). Expected: all green.
- [ ] **Step 5: Write `docs/adr/ADR-021-ink.md`** in the ADR-020 format (Date
      2026-12-23, Status Accepted; Context, Decision, Alternatives Considered,
      Consequences). Content from the spec's Approaches section: Ink chosen; own
      layer and clack-only rejected; OpenTUI and blessed ruled out; measured
      cost (46 packages, +25 MB, audit clean, Node ≥ 22); spike result; rule
      that every Ink screen has a non-Ink fallback and plain output when not a
      TTY.

---

### Task 2: Build events and the plain reporter

**Files:**

- Create: `src/build-events.ts`, `src/reporters/plain.ts`,
  `test/build-events.test.ts`, `test/reporters-plain.test.ts`
- Modify: `src/build.ts`, `src/image-cache.ts`, `src/image-processing.ts`,
  `src/config.ts`, `src/cli.ts`, `src/dev.ts`,
  `test/image-cache-rename.test.ts`, `test/image-prune.test.ts`,
  `test/image-config.test.ts`

**Interfaces:**

- Produces (`src/build-events.ts`):

```ts
export type BuildStage =
  | 'config'
  | 'validate'
  | 'sidecars'
  | 'galleries'
  | 'posts'
  | 'pages'
  | 'images'
  | 'assets'
  | 'prune'
  | 'render';
export type BuildEvent =
  | { readonly type: 'stage-start'; readonly stage: BuildStage }
  | {
      readonly type: 'stage-end';
      readonly stage: BuildStage;
      readonly durationMs: number;
    }
  | {
      readonly type: 'photo';
      readonly index: number;
      readonly total: number;
      readonly slug: string;
      readonly fromCache: boolean;
    }
  | { readonly type: 'notice'; readonly message: string } // immediate info line
  | { readonly type: 'warning'; readonly message: string } // immediate warning line
  | { readonly type: 'pruned'; readonly files: readonly string[] };
export type BuildEventSink = (event: BuildEvent) => void;
export interface BuildReporter {
  readonly start: (clean: boolean) => void;
  readonly onEvent: BuildEventSink;
  readonly finish: (result: BuildResult) => void | Promise<void>;
  readonly fail: (error: unknown) => void | Promise<void>;
}
```

- `BuildOptions` gains `readonly onEvent?: BuildEventSink`. `BuildResult`
  unchanged. `notice`/`warning` events carry only the lines printed **during**
  the build today; `result.notices`/`result.warnings` are still printed by
  `finish`.
- `processAllPhotosWithCache(photos, projectDir, distDir, config, emit?: BuildEventSink)`;
  `processPhoto(sourcePath, gallerySlug, distDir, config, onWarning?: (message: string) => void)`.
- `LoadedSiteConfig` gains `readonly warnings: readonly string[]`;
  `parseImageConfig` no longer warns; new
  `imageConfigWarnings(config: ImageConfig): readonly string[]` returns the
  max_dimension message (text identical to today's, including the `Warning: `
  prefix).
- `createPlainReporter(out?: { log(s: string): void; warn(s: string): void; error(s: string): void }): BuildReporter`
  in `src/reporters/plain.ts`.

- [ ] **Step 1: Write the failing tests.** `test/build-events.test.ts` (fixture
      site as in `test/build.test.ts`):
  - `emits stage-start/stage-end for every stage in pipeline order` — stage list
    equals
    `['config','validate','sidecars','galleries','posts','pages', 'images','assets','prune','render']`,
    each end after its start, `durationMs >= 0`.
  - `emits one photo event per photo with index 1..total`.
  - `does not write to the console` — spies on `console.log/warn/error`, a build
    with a cache hit and a pruned image: zero calls.
  - `emits the cache summary as a notice` — second build:
    `{ type: 'notice', message: 'Image cache: 6/6 photos skipped (unchanged)' }`
    (count from fixture).
  - `emits pruned files` — after deleting a photo, one `pruned` event whose
    `files` equal `result.prunedImages`.

  `test/reporters-plain.test.ts`:
  - `prints today's lines in order` — feed `start(false)`, a notice, a pruned
    event, `finish(result)` with one notice and one warning; collected lines
    equal
    `['Obscura — building site…\n', 'Image cache: …', ...formatPrunedImages(files), 'ℹ <notice>', '\n⚠ Warnings:\n', '<warning>', '', '✓ Built N pages, M photos in Xms']`,
    with the warning lines on `warn`.
  - `clean header` — `start(true)` logs `'Obscura — clean build…\n'`.
  - `fail prints cause` — `fail(new Error('a', { cause: new Error('b') }))` →
    `error` lines `'\n✗ Build failed: a'`, `'  Caused by: b'`.

- [ ] **Step 2:** Run
      `npx vitest run test/build-events.test.ts test/reporters-plain.test.ts`.
      Expected: FAIL (module not found).
- [ ] **Step 3: Implement.** Wrap each pipeline section of `build()` in
      `stage-start`/`stage-end` (sections: config = 1–2; validate = 3–4 incl.
      clean; sidecars = 5; galleries = 6–6c; posts = 7; pages = 8–9; images =
      10–11; assets = 12–12b; prune = 12c; render = 13–14). Replace every
      `console.*` in `build.ts`, `image-cache.ts`, `image-processing.ts`,
      `config.ts` with events (`config` warnings → `warning` events from
      `build()`; small-image warning → `warning` via `onWarning`). Move the
      output of `cli.ts` into `createPlainReporter`; `cli.ts` = `start`,
      `build(dir, { clean, onEvent })`, `finish`/`fail`, exit code 1 on fail.
      `dev.ts` passes `onEvent: createPlainReporter().onEvent` and keeps its own
      messages.
- [ ] **Step 4:** Update the three existing tests that spy on `console` to
      collect events instead (same assertions on message text). Run the full
      checks. Expected: all green; `npm run build` output identical to before
      (compare with the output recorded in the spec conversation: cache line, ℹ
      language notice, ⚠ EXIF block, ✓ summary).

---

### Task 3: Live build progress

**Files:**

- Create: `src/tui/build-progress.tsx`, `test/tui-build-progress.test.tsx`
- Modify: `src/cli.ts`

**Interfaces:**

- Consumes: `BuildEvent`, `BuildReporter`, `createPlainReporter` (Task 2).
- Produces: `BuildProgress` component
  (`props: { events: readonly BuildEvent[]; result?: BuildResult; error?: unknown; clean: boolean; projectDir: string }`)
  and `createLiveReporter(projectDir: string): BuildReporter` (Ink `render` in
  the normal screen, `finish`/`fail` resolve after unmount so the next Ink app
  can render).

- [ ] **Step 1: Write the failing tests** (`ink-testing-library`, feed props):
  - `shows a line per started stage with ✓ and duration when ended`.
  - `shows n/total and the current photo during images` — after photo 3 of 10:
    frame contains `3/10` and the slug.
  - `prints notices, warnings and summary as static lines` — summary text equals
    the plain reporter's `✓ Built …` line.
  - `shows warning paths relative to projectDir` — a warning containing
    `<projectDir>/site/content/photos/a.jpg` renders
    `site/content/photos/a.jpg`.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3: Implement.** Stage line: spinner (`@inkjs/ui` `Spinner`) while
      running, `✓ <stage> <ms>ms` when done; progress bar only during `images`.
      Notices/warnings/summary via `<Static>`. `cli.ts`: live reporter when
      `process.stdout.isTTY && !process.env['CI']`, else plain.
- [ ] **Step 4:** Full checks green; run `npm run build` in a terminal (live)
      and `npm run build | cat` (plain, identical to before).

---

### Task 4: Sidecar session (save, clear, undo)

**Files:**

- Modify: `src/sidecar-edit.ts`, `test/sidecar-edit.test.ts`
- Create: `src/sidecar-session.ts`, `test/sidecar-session.test.ts`

**Interfaces:**

- `SidecarEdits.license` becomes `readonly license?: string | null` (`null`
  deletes the key → site default). `writeSidecarEdits` handles it.
- Produces (`src/sidecar-session.ts`):

```ts
export interface FieldValues {
  readonly title: string;
  readonly location: string;
  readonly caption: string;
  readonly tags: readonly string[];
  readonly license: string | undefined;
}
export interface UndoEntry {
  readonly index: number;
  readonly previous: SidecarEdits;
}
export interface SessionState {
  readonly targets: readonly SidecarEditTarget[]; // currentValues = saved state
  readonly original: readonly FieldValues[]; // at session start
  readonly pending: ReadonlyMap<number, SidecarEdits>;
  readonly undo: readonly UndoEntry[];
}
export function createSession(
  targets: readonly SidecarEditTarget[],
): SessionState;
export function fieldValues(state: SessionState, index: number): FieldValues; // saved + pending
export function setPending(
  state: SessionState,
  index: number,
  edits: SidecarEdits,
): SessionState;
export function discardPending(
  state: SessionState,
  index: number,
): SessionState;
export function hasPending(state: SessionState, index: number): boolean;
export type WriteFn = (
  sidecarPath: string,
  edits: SidecarEdits,
) => Promise<void>;
export function saveEdits(
  state: SessionState,
  index: number,
  write: WriteFn,
): Promise<SessionState>;
export function undoLast(
  state: SessionState,
  write: WriteFn,
): Promise<{ readonly state: SessionState; readonly index: number } | null>;
export function hasNetChanges(state: SessionState): boolean;
export function isComplete(values: FieldValues): boolean; // title, location, caption, ≥1 tag
```

- Move `buildContextLine(target: SidecarEditTarget): string` (the EXIF line)
  unchanged from `src/sidecar-cli.ts` to `src/sidecar-edit.ts` and export it;
  both editors use it.

- [ ] **Step 1: Write the failing tests.**
  - `writeSidecarEdits clears a field` — `{ caption: '' }` → file has
    `caption: ""` (or empty), other keys and a `# comment` line unchanged.
  - `writeSidecarEdits removes license on null`.
  - `keeps comments and key order` (Review Focus 1) — hand-written sidecar with
    a comment between keys, save `{ title: 'X' }`, only the title line differs.
  - `saveEdits writes only keys that differ from saved values` — pending
    `{ title: same, caption: 'new' }` → `write` called with
    `{ caption: 'new' }`.
  - `saveEdits with no real change does not write and pushes no undo`.
  - `undoLast writes previous values back and returns the photo index`.
  - `undoLast with pending edits on that photo discards them first without writing`.
  - `hasNetChanges false after save followed by undo`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** Pure functions; `saveEdits` and `undoLast` call
      `write` and return the next state with `targets[index].currentValues`
      updated.
- [ ] **Step 4:** Full checks green.

---

### Task 5: Suggestions

**Files:**

- Create: `src/suggestions.ts`, `test/suggestions.test.ts`

**Interfaces:**

- Consumes: `slugifyTag`, `slugifyLocation` from `src/slugs.ts`.
- Produces:

```ts
export type Slugify = (value: string) => string;
export interface Suggestion {
  readonly value: string;
  readonly slug: string;
  readonly count: number;
}
export function buildPool(
  values: readonly string[],
  slugify: Slugify,
): readonly Suggestion[];
export function rankSuggestions(
  pool: readonly Suggestion[],
  query: string,
  slugify: Slugify,
  options?: {
    readonly exclude?: readonly string[];
    readonly previous?: string;
    readonly limit?: number;
  },
): readonly Suggestion[]; // default limit 5
export function canonicalSpelling(
  pool: readonly Suggestion[],
  typed: string,
  slugify: Slugify,
): string;
export function similarTo(
  pool: readonly Suggestion[],
  typed: string,
  slugify: Slugify,
): Suggestion | undefined;
export function parseTagInput(input: string): readonly string[];
export function poolsFromTargets(targets: readonly SidecarEditTarget[]): {
  readonly tags: readonly Suggestion[];
  readonly locations: readonly Suggestion[];
};
```

- [ ] **Step 1: Write the failing tests.**
  - `buildPool groups by slug and prefers the most used spelling` —
    `['Berlin','berlin','Berlin']` → one entry `{ value: 'Berlin', count: 3 }`;
    tie → first seen.
  - `rank: word-start matches before substring, then by count` — pool
    `Hamburg, Germany` (184), `Berlin, Germany` (9), `Germany` (1), `Augsburg`
    (2); query `ger` → `Hamburg, Germany`, `Berlin, Germany`, `Germany` (all
    word-start, by count). Query `burg` → `Hamburg, Germany`, `Augsburg` (both
    substring matches, by count). Query `aug` → `Augsburg` (word start).
  - `rank ignores case and accents` — `koth` and `koeth` both find `Köthen`.
  - `rank with empty query puts previous first`.
  - `rank excludes given values` (tags already on the photo).
  - `canonicalSpelling returns existing spelling for same slug` — `berlin` →
    `Berlin`; unknown → typed unchanged.
  - `similarTo` — `streetphotography` vs pool `street-photography` → match;
    identical slug → `undefined`.
  - `parseTagInput` (Review Focus 2) — `' Street,  street ,StreetPhotography'` →
    `['street', 'streetphotography']`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** Matching compares the query, folded
      (`toLowerCase().normalize('NFD')` minus `\p{M}`), against both the folded
      value and its slug; "word start" = position 0 or after a space, comma or
      hyphen.
- [ ] **Step 4:** Full checks green.

---

### Task 6: Terminal capabilities

**Files:**

- Create: `src/terminal/capabilities.ts`, `test/terminal-capabilities.test.ts`

**Interfaces:**

```ts
export type UiMode = 'none' | 'plain' | 'full';
export type PreviewKind = 'kitty' | 'iterm' | 'truecolor' | '256' | 'none';
export interface TerminalInfo {
  readonly isTTY: boolean;
  readonly columns: number;
  readonly rows: number;
  readonly env: Readonly<Record<string, string | undefined>>;
}
export const MIN_COLUMNS = 80;
export const MIN_ROWS = 24;
export function detectUiMode(t: TerminalInfo, plain: boolean): UiMode;
export function detectPreview(
  t: TerminalInfo,
  override?: PreviewKind,
): PreviewKind;
export function parseCellSizeReply(
  reply: string,
): { readonly width: number; readonly height: number } | undefined;
export function queryCellRatio(
  input: NodeJS.ReadStream,
  output: NodeJS.WriteStream,
  timeoutMs?: number,
): Promise<number>; // default 150 → 2.0 on no answer
```

- [ ] **Step 1: Write the failing tests** (table-driven):
  - `detectUiMode`: not TTY → `none`; `plain` → `plain`; `TERM=dumb` → `plain`;
    79×40 → `plain`; 80×24 → `full`.
  - `detectPreview`: `NO_COLOR=1` → `none`; `TERM=dumb` → `none`;
    `TERM_PROGRAM=ghostty` → `kitty`; `TERM=xterm-kitty` → `kitty`;
    `TERM_PROGRAM=iTerm.app` → `iterm`; `TERM_PROGRAM=WezTerm` → `iterm`;
    `COLORTERM=truecolor` / `24bit` → `truecolor`; nothing → `256`; override
    wins except when not a TTY (`none`).
  - `parseCellSizeReply('\x1b[6;20;10t')` → `{ height: 20, width: 10 }`; garbage
    → `undefined`.
  - `queryCellRatio` with fake streams: reply → `2.0` for 20/10, `2.1` for
    21/10; no reply within timeout → `2`; restores raw mode afterwards.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** `queryCellRatio` writes `\x1b[16t`, reads in raw
      mode until `t` or timeout.
- [ ] **Step 4:** Full checks green.

---

### Task 7: Image encoding

**Files:**

- Create: `src/terminal/kitty-diacritics.ts`, `src/terminal/image.ts`,
  `test/terminal-image.test.ts`

**Interfaces:**

```ts
export interface CellBox {
  readonly cols: number;
  readonly rows: number;
}
export function fitImage(
  width: number,
  height: number,
  box: CellBox,
  cellRatio: number,
): CellBox;
export interface PreviewImage {
  readonly png: Buffer;
  readonly width: number;
  readonly height: number;
}
export function loadPreviewImage(
  photoPath: string,
  maxPx?: number,
): Promise<PreviewImage>; // default 800, EXIF-rotated
export function kittyTransmit(png: Buffer, id: number, box: CellBox): string; // a=T,f=100,U=1,q=2, 4096-byte chunks
export function kittyPlaceholderLines(
  id: number,
  box: CellBox,
): readonly string[];
export const KITTY_DELETE_ALL: string; // '\x1b_Ga=d,d=A,q=2\x1b\\'
export function itermImage(png: Buffer, box: CellBox): string; // OSC 1337 inline, width/height in cells
export function halfBlockLines(
  photoPath: string,
  box: CellBox,
  depth: 'truecolor' | '256',
): Promise<readonly string[]>;
export function rgbTo256(r: number, g: number, b: number): number;
```

`KITTY_DIACRITICS: readonly number[]` — the 297 code points from the Kitty
graphics protocol's row/column diacritics list (source:
`https://raw.githubusercontent.com/kovidgoyal/kitty/master/gen/rowcolumn-diacritics.txt`,
first column), with a comment naming the source.

- [ ] **Step 1: Write the failing tests.**
  - `fitImage`: 3:2 into 60×20 with ratio 2 → `{ cols: 60, rows: 20 }`; 2:3
    portrait into 60×20 → `{ cols: 27, rows: 20 }` (`round(20·2·2/3)`); 4:1
    panorama → `{ cols: 60, rows: 8 }`; square with ratio 2.2 → rows 20, cols
    `round(20·2.2)` = 44; never below 1×1.
  - `kittyTransmit` splits into chunks of ≤ 4096 base64 chars, first chunk has
    `a=T,f=100,t=d,i=<id>,q=2,U=1,c=<cols>,r=<rows>`, last has `m=0`.
  - `kittyPlaceholderLines(1000, {cols:3, rows:2})` → 2 lines, each starts with
    fg `\x1b[38;2;0;3;232m`, line y = `U+10EEEE + D[y] + D[0] + U+10EEEE×2`,
    ends `\x1b[39m`.
  - `itermImage` starts
    `\x1b]1337;File=inline=1;width=<cols>;height=<rows>;preserveAspectRatio=1:`,
    ends `\x07`.
  - `halfBlockLines` on a 4×4 generated PNG (sharp `create`) returns `rows`
    lines of `cols` `▀` each; 256 mode uses `38;5;` / `48;5;`.
  - `rgbTo256(255,0,0)` → 196; `(128,128,128)` → a grey-ramp index.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** Half blocks resize to `cols × rows·2` with
      `fit: 'fill'` after `fitImage` (the ratio is already in the box).
- [ ] **Step 4:** Full checks green.

---

### Task 8: Editor components

**Files:**

- Create: `src/tui/photo-list.tsx`, `src/tui/preview.tsx`,
  `src/tui/text-field.tsx`, `src/tui/tag-field.tsx`,
  `src/tui/suggestion-list.tsx`, `src/tui/key-bar.tsx`,
  `test/tui-components.test.tsx`

**Interfaces:**

- Consumes: Tasks 4, 5, 7.
- Produces (props are `readonly`):
  - `PhotoList { targets; selected: number; marks: readonly ('complete'|'missing'|'pending')[]; height: number; filterLabel: string }`
    — shows title or file name, gallery headings when > 1 gallery, scrolls to
    keep `selected` visible.
  - `Preview { photoPath: string; kind: PreviewKind; box: CellBox; cellRatio: number; imageId: number }`
    — loads asynchronously, shows `loading…`, then the image; on error shows
    `no preview` (Review Focus 3). For `iterm` it reserves an empty box and
    writes `itermImage` at the box position after render (position passed in as
    `origin: { x: number; y: number }`).
  - `TextField { label; value; focused; onChange; multiline?: boolean; suggestions?: readonly Suggestion[]; onAccept? }`
    — caption uses `multiline` (wraps, up to 3 visible lines).
  - `TagField { tags: readonly string[]; focused; pool; previous?: readonly string[]; onChange(tags) }`
    — comma/Enter adds (via `parseTagInput` + `canonicalSpelling`), Backspace on
    empty removes last, suggestions exclude present tags, `similarTo` hint.
  - `LicenseField { value: string | undefined; defaultLicense: string; focused; onChange(value: string | null) }`
    — select of `KNOWN_LICENSE_TYPES` (labels from `LICENSE_LABELS`), "site
    default (<label>)" → `null`, "custom text" → text input.
  - `SuggestionList { items; selected }`,
    `KeyBar { context: 'list' | 'field' }`.
- [ ] **Step 1: Write the failing tests:**
  - `PhotoList marks` — frame shows `✓`, `·`, `●` for the three marks and the
    title instead of the file name when set.
  - `Preview shows no preview for a corrupt file` — temp file with `not a jpeg`
    bytes, `kind: 'truecolor'` → frame contains `no preview`.
  - `TextField accepts top suggestion with Tab` — typing `ham` with pool
    containing `Hamburg, Germany` then Tab → `onChange('Hamburg, Germany')`.
  - `TextField keeps typed text on Enter`.
  - `TagField adds lowercase tag on comma` — `Street,` → `['street']`.
  - `TagField Backspace on empty removes last tag`.
  - `TagField shows similar-to hint` for `streetphotography` vs pool
    `street-photography`.
  - `LicenseField choosing site default calls onChange(null)`.
  - `KeyBar list context lists ↑↓ photo, Tab fields, u undo, p copy previous, f filter, q quit`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** Use `@inkjs/ui` `TextInput` for single-line fields;
      write `multiline` handling in `text-field.tsx` if `TextInput` can't wrap.
- [ ] **Step 4:** Full checks green.

---

### Task 9: SidecarApp

**Files:**

- Create: `src/tui/sidecar-app.tsx`, `src/tui/gallery-picker.tsx`,
  `test/tui-sidecar-app.test.tsx`

**Interfaces:**

- Consumes: Tasks 4–8.
- Produces:

```ts
export interface SidecarAppProps {
  readonly galleries: readonly GalleryEntry[];
  readonly preselected?: readonly string[]; // from --gallery
  readonly initialFilter: EditableField | 'all';
  readonly loadTargets: (
    slugs: readonly string[],
  ) => Promise<readonly SidecarEditTarget[]>;
  readonly allTargets: readonly SidecarEditTarget[]; // every gallery, scanned at start: suggestion pool
  readonly defaultLicense: string;
  readonly preview: PreviewKind;
  readonly cellRatio: number;
  readonly write: WriteFn;
  readonly onExit: (result: { readonly changed: boolean }) => void;
}
export function runSidecarApp(
  props: Omit<SidecarAppProps, 'onExit'>,
): Promise<{ readonly changed: boolean }>; // render with alternateScreen, resolves on exit
```

- [ ] **Step 1: Write the failing tests** (fake `write`, `preview: 'none'`,
      stdout columns/rows set on the test stdout):
  - `↓ moves to the next photo and saves pending edits of the previous`.
  - `↑ goes back; edited values are shown` (the "go back" requirement).
  - `u undoes the last save and selects that photo`.
  - `p copies location and tags from the previous photo in the list`.
  - `f cycles filter all → title → location → caption → tags → all`; filtered
    list keeps a just-completed photo until the next filter change.
  - `letters typed in a field go into the field` (Review Focus 4) — focus
    caption, type `qupf` → caption `qupf`, app still open, no undo/copy.
  - `q saves pending edits and exits with changed: true`; with nothing edited →
    `changed: false`.
  - `Ctrl+C saves pending edits before exit` (Review Focus 5).
  - `resize below 80×24 shows the size message, enlarging restores the editor`
    (Review Focus 5) — emit `resize` on the test stdout.
  - `gallery picker shown when more than one gallery and none preselected; skipped with preselected; g in the list reopens it`.
  - `a location added on one photo is suggested on the next; undoing it removes the suggestion again`
    — pools = `poolsFromTargets` over `allTargets` with entries replaced by the
    session's saved targets (matched by `sidecarPath`).
  - `status line shows Saved <name> after a save`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** `useReducer` over
      `{ session: SessionState; selected; focus: 'list' | field; filter; size }`;
      saves run as effects; list width 30, preview box = remaining width × (rows
      − fields − header/key bar); kitty images transmitted once per photo and
      size; `KITTY_DELETE_ALL` on exit. List-only keys are ignored while a field
      has focus.
- [ ] **Step 4:** Full checks green.

---

### Task 10: Step-by-step fallback

**Files:**

- Create: `src/sidecar-plain.ts`, `test/sidecar-plain.test.ts`

**Interfaces:**

- Consumes: Tasks 4, 5, 7 (half blocks only).
- Produces:

```ts
export type PlainAction =
  | 'title'
  | 'location'
  | 'caption'
  | 'tags'
  | 'license'
  | 'next'
  | 'previous'
  | 'jump'
  | 'undo'
  | 'quit';
export function plainMenuOptions(
  state: SessionState,
  index: number,
): readonly {
  readonly value: PlainAction;
  readonly label: string;
  readonly hint?: string;
}[];
export function runPlainEditor(
  props: Omit<SidecarAppProps, 'onExit' | 'cellRatio'>,
): Promise<{ readonly changed: boolean }>;
```

- [ ] **Step 1: Write the failing tests** for `plainMenuOptions`: no `previous`
      on the first photo, no `next` on the last, no `undo` with an empty stack,
      field options show current values as hints.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement** `runPlainEditor` with clack: gallery `select`
      (unless preselected), filter `select`, then per photo: preview (half
      blocks or none), context line, summary line, menu `select`; edit one field
      per action (`text` with `initialValue` for title/caption; `autocomplete`
      for location; `autocompleteMultiselect` + `text` for new tags; license
      `select`), save immediately with `saveEdits`. No "Continue?" prompt.
- [ ] **Step 4:** Full checks green; manual run with `--plain` on the sample
      site.

---

### Task 11: sidecar-cli and `--build`

**Files:**

- Rewrite: `src/sidecar-cli.ts`
- Create: `src/sidecar-flow.ts`, `test/sidecar-flow.test.ts`

**Interfaces:**

```ts
export interface SidecarOptions {
  readonly build: boolean;
  readonly clean: boolean;
  readonly plain: boolean;
  readonly preview?: PreviewKind;
  readonly galleries: readonly string[];
  readonly filter: EditableField | 'all';
}
export function parseSidecarArgs(argv: readonly string[]): SidecarOptions; // throws on unknown option/value
export interface SidecarFlowDeps {
  readonly build: (opts: BuildOptions) => Promise<BuildResult>;
  readonly reporter: () => BuildReporter;
  readonly edit: () => Promise<{ readonly changed: boolean }>;
  readonly log: (line: string) => void;
}
export function runSidecarFlow(
  options: SidecarOptions,
  deps: SidecarFlowDeps,
): Promise<number>; // exit code
```

`--no-preview` = `preview: 'none'`; `--preview=<kind>`; `--gallery <slug>`
repeatable; `--filter title|location|caption|tags|all`.

- [ ] **Step 1: Write the failing tests:**
  - `parseSidecarArgs` for each option, defaults, repeated `--gallery`, unknown
    option throws with a usage hint.
  - `--build runs build, editor, rebuild when changed` — call order
    `build(clean)`, `edit`, `build(no clean)`.
  - `--build skips rebuild when nothing changed` — logs
    `Nothing changed, site is up to date.`
  - `--build does not open the editor when the first build fails` — exit code 1,
    `edit` not called.
  - `without --build no build runs`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** `sidecar-cli.ts`: parse args; mode via
      `detectUiMode`; `none` → message
      `npm run sidecar needs an interactive terminal.` and exit 1; preview via
      `detectPreview`; cell ratio via `queryCellRatio` (full mode only); without
      `--build`, generate missing sidecars for the chosen galleries in
      `loadTargets` (as today); reporter = live on TTY, plain otherwise.
- [ ] **Step 4:** Full checks green. Manual: `npm run sidecar`,
      `npm run sidecar -- --build`, `npm run sidecar -- --plain` on the sample
      site.

---

### Task 12: Docs, changelog, beans, manual check

**Files:**

- Modify: `docs/cli.md`, `docs/getting-started.md` (sidecar section),
  `README.md` (feature line; screenshot note), `CHANGELOG.md` (`## Unreleased`),
  `.beans/obscura-lt6v…md`, `.beans/obscura-5n0y…md`

- [ ] **Step 1:** `docs/cli.md`: rewrite `npm run sidecar` section (both
      editors, keys, options, preview levels, `--build`); `npm run build`: live
      progress on a terminal, plain when piped.
- [ ] **Step 2:** `CHANGELOG.md` `## Unreleased`: new sidecar editor, `--build`,
      build progress, new dependencies (run `npm install` after pulling).
- [ ] **Step 3:** Manual check by the maintainer in Ghostty: real image,
      portrait/square/panorama proportions, resize, typing, undo, quit clean.
      Record the result in `obscura-lt6v`.
- [ ] **Step 4:** Beans: check off `obscura-lt6v` items; `obscura-5n0y`
      completed with a summary noting iTerm2/WezTerm/Windows Terminal untested.
      `npm audit` 0 vulnerabilities, full checks green.
- [ ] **Step 5:** Report to the maintainer that everything is uncommitted and
      propose commits (each ending `[obscura-lt6v]`):
      `build(deps): add Ink and ADR-021`,
      `feat(build): progress events and live build output`,
      `feat(sidecar): full-screen editor with previews, autosave and undo`,
      `feat(sidecar): step-by-step fallback and --build`,
      `docs: sidecar TUI and build progress`.
