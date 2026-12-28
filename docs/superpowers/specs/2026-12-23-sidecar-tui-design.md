# Sidecar TUI — Design Spec

- **Date:** 2026-12-23
- **Status:** Implemented (#44)
- **Ticket:** `obscura-lt6v` (child: `obscura-5n0y`, terminal image preview)
- **Branch:** `feat/sidecar-tui`
- **Related, separate tickets:** `obscura-4jnd` (location pages lowercase the
  stored spelling), `obscura-ov4m` (dev drops changes during a rebuild),
  `obscura-qy9c` (dev TUI, builds on this work)

## Summary

Turn `npm run sidecar` into a full-screen terminal app built on
[Ink](https://github.com/vadimdemedes/ink): a photo list, a real image preview,
every editable field on one screen, automatic saving with undo, and suggestions
for tags and locations. A new `--build` option makes it one command for a new
batch of photos: build, edit, rebuild on quit.

On the way, `build()` stops printing and reports progress events instead, so
`npm run build` gets a live progress display too.

Basic terminals keep a working, improved step-by-step editor; pipes and CI get
plain text.

## Why

The maintainer, preparing new photos for coma.photography (~320 photos):

1. **Two commands for one goal.** Today it is `build`, then `sidecar`. The
   sidecar CLI already creates missing sidecars, but not the images or the site,
   so after editing `dist/` is missing or stale.
2. **No way back.** The editor walks photo by photo through 6–7 prompts and asks
   "Continue?" after each save. A mistake noticed later means starting over.
3. **It looks dated.** Prompts scroll past; the half-block preview scrolls away
   above them.

And a requirement: **there is always a working fallback** for less capable
terminals.

## Goals

- `npm run sidecar` opens a full-screen editor on capable terminals: list of
  photos, preview, EXIF line, all fields; move freely between photos and fields.
- Real images on terminals that can show them, coloured blocks elsewhere, in
  correct proportions.
- Edits save automatically; `u` undoes.
- Tag and location suggestions as you type, one entry per slug, in the spelling
  the site already uses.
- `npm run sidecar -- --build`: build with progress → editor → incremental
  rebuild on quit (skipped when nothing changed).
- `npm run build` shows live progress on a terminal; same text as today when
  piped.
- Fallback that always works: step-by-step editor with back/forward, also
  available as `--plain`.

## Non-goals

- No dev-server TUI, live reload, shortcuts or port selection (`obscura-qy9c`).
- No fix for dropped rebuilds in `dev` (`obscura-ov4m`).
- No change to how location pages display names (`obscura-4jnd`).
- No new editable fields. The set stays: title, location, caption, tags,
  license.
- No bulk editing of several photos in one action (beyond "copy from previous
  photo").
- No mouse support.
- No change to sidecar file format or to the generated site.
- `init`, `migrate`, `validate`, `recover` keep their output for now.

## Anti-goals

- A fancy editor that **breaks on a plain terminal**, over SSH, or in a terminal
  without image support.
- Edits that reach a sidecar **unnoticed** (autosave must be visible and
  undoable) or that **rewrite** a sidecar beyond the changed keys (comments and
  key order stay, as `writeSidecarEdits` does today via `yaml` documents).
- Garbled `npm run build` logs in CI.

## Approaches

How to build the full-screen editor:

1. **Ink, React for the terminal (chosen).** Layout, focus, text input
   (`@inkjs/ui`), resize handling and alternate screen come with it; tests via
   `ink-testing-library`. Cost, measured in a scratch install: `ink` 8, `react`
   19, `@inkjs/ui` 2 add 46 packages (+25 MB, 18 MB of it `es-toolkit`), no
   native add-ons, `npm audit` clean, Node ≥ 22 (fits the CI matrix 22/24/26).
   Needs `.tsx` and two tsconfig settings.
2. **Own terminal layer, no dependency.** Full control, easy image placement,
   but text editing (cursor, wide characters, umlauts, paste, resize) is 1,000+
   lines of non-photography code to maintain. Rejected.
3. **Better clack wizard only.** Cheapest, doesn't fix "dated". Rejected as the
   main UI; it **is** the fallback (below).

Ruled out early: OpenTUI (needs Node ≥ 26.4 with `--experimental-ffi`), blessed
(unmaintained).

**Spike result** (throwaway, scratchpad, Ghostty): Ink hosts a real photo
preview. With Kitty graphics + Unicode placeholders the image is ordinary text
cells inside Ink's layout: sharp, correct proportions, no flicker when switching
photos, stays in place while typing, clean exit. Absolute-position overlay and
half blocks also work but were stretched because the spike assumed cells are
exactly 2:1. Hence the cell-size query below. Redraw on terminal resize had to
be wired explicitly.

## Design

### Modes

Picked at start, in this order:

| Condition                                              | Mode                                                                                                 |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| stdin or stdout not a TTY                              | **No editor.** `sidecar` exits with a clear message; `sidecar --build` and `build` print plain text. |
| `--plain`, `TERM=dumb`, or terminal smaller than 80×24 | **Step-by-step editor** (clack)                                                                      |
| otherwise                                              | **Full-screen editor** (Ink, alternate screen)                                                       |

Preview level, independent of mode:

| Terminal                                                  | Preview                                                               |
| --------------------------------------------------------- | --------------------------------------------------------------------- |
| Ghostty, Kitty (Kitty graphics with Unicode placeholders) | real image, as placeholder cells                                      |
| iTerm2, WezTerm (iTerm2 inline images)                    | real image, drawn at the preview box's position after each Ink render |
| `COLORTERM=truecolor`/`24bit`                             | 24-bit half blocks                                                    |
| other colour terminals                                    | 256-colour half blocks                                                |
| `NO_COLOR`, `TERM=dumb`, or `--no-preview`                | none                                                                  |

Detection uses `TERM_PROGRAM`, `TERM` and `COLORTERM`. An override
`--preview=kitty|iterm|truecolor|256|none` exists for terminals that lie and for
testing. Unknown terminals never get a real-image protocol, only half blocks.
iTerm2 and WezTerm are untested; the maintainer only has Ghostty.

**Cell proportions:** before Ink starts, ask the terminal for its cell size in
pixels (`CSI 16 t` → `CSI 6;h;w t`) with a short timeout (~150 ms); on no answer
assume height = 2 × width. All image fitting (placeholders, overlay, half
blocks) uses the ratio so any aspect (portrait, square, 4:1 panorama) fits the
preview box without distortion.

### Full-screen editor

```
 obscura · sidecar                       landscapes · 3 of 24 · undo: 2
╭ Photos ────────────╮╭──────────────────────────────────────────────╮
│ ✓ dune-morning     ││                                              │
│ ✓ salt-flats       ││              [ photo preview ]               │
│ ▸ ridge-at-dusk  ● ││                                              │
│ · tidepool         │╰──────────────────────────────────────────────╯
│ · coastal-fog      │ Fujifilm X-T5 · 2026-09-14 · 23mm · f/8 · 1/250s
│                    │ Title     Ridge at dusk
│ filter: no caption │ Location  Dolomites ▾
│                    │ Caption   ▏
│                    │ Tags      mountains ✕  light ✕  ▏
│                    │ License   CC BY-NC 4.0 ▾
╰────────────────────╯
 ↑↓ photo · Tab fields · u undo · p copy previous · f filter · q quit
```

- **List** (left): photos of the chosen galleries, grouped under gallery
  headings when more than one. Each entry shows the photo title, or the file
  name when there is none. Marks: `✓` title, location, caption and tags all
  filled; `·` something missing; `●` edits on the current photo not yet saved.
- **Preview + EXIF line + fields** (right). EXIF line as today's
  `buildContextLine`.
- **Keys** — in the list: ↑↓ photo, PgUp/PgDn/Home/End, Enter or Tab into the
  fields, `f` cycle filter (all / missing title / location / caption / tags),
  `g` choose galleries, `u` undo, `p` copy location + tags from the previous
  photo in the list, `q`/Esc quit. In the fields: Tab/Shift-Tab or ↑↓ between
  fields, typing edits, Esc back to the list. A key bar at the bottom always
  shows what applies.
- **Start:** galleries from `--gallery <slug>` (repeatable) or a picker screen
  if there is more than one gallery (with "All galleries"); filter from
  `--filter <field>` or "all". Same counts as today's prompts.
- **Responsive:** the preview box takes what is left after the list (fixed width
  ~30) and the fields; it shrinks first. Resizing redraws at once. Under 80×24
  the app says so and suggests `--plain` instead of drawing a broken screen.

### Saving and undo

- Changes on a photo are written when you **leave the photo** (move in the list,
  filter, quit), on `q`, and on Ctrl+C before exiting. The status line shows
  `Saved ridge-at-dusk`.
- Only changed keys are written, through the existing `writeSidecarEdits`
  (extended so a field can be **cleared**: an emptied field writes an empty
  value, which the step-by-step editor today cannot do).
- **Undo** (`u`) keeps an in-memory stack for the session: each save pushes the
  previous values of the changed keys for that sidecar; `u` writes them back and
  moves the list to that photo. Unsaved edits on the current photo are discarded
  by `u` first (no write needed). The stack is gone after quit.
- Values a session adds (a new tag or location) disappear from suggestions again
  when undo removes their last use.

### Suggestions

- Pool: every tag and location in **all** galleries' sidecars (as today),
  grouped by `slugifyTag` / `slugifyLocation`, so each appears once. The
  shown/written spelling is the one most sidecars use (ties: first found).
  Counts are shown: `Hamburg, Germany (184)`.
- While typing, a small list under the field: matches at the start of a word
  first, then anywhere; case and accents ignored (compare via the slug
  function); within a group, higher count first. Tab or → takes the top
  suggestion, ↑↓ picks, Enter keeps exactly what was typed.
- **Tags** are lowercased as typed. Comma or Enter turns the text into a tag;
  Backspace in an empty input removes the last tag; tags already on the photo
  are not suggested.
- **Caption** is shown wrapped (up to 3 lines in the field, more scrolls) and
  edited in a wrapping input: captions on the real site run to several lines, a
  one-line input that scrolls sideways would be unusable. If `@inkjs/ui`'s
  `TextInput` can't wrap, a small own component.
- **Locations** keep their capitalisation (the maintainer's convention:
  `City, Country`). Typing a value that has the same slug as an existing one but
  a different spelling writes the existing spelling and says so.
- A typed value whose slug differs only by hyphens from an existing one
  (`streetphotography` vs `street-photography`) shows a non-blocking hint
  "similar to …".
- With the field empty, the first suggestion is the previous photo's value.
- **License:** a select of the known license types plus "custom text"; shows the
  site default from `site.yaml` when the photo has none.

### `--build`

`npm run sidecar -- --build`:

1. Runs `build()` with the progress display (below). A failed build (hard error)
   prints the error and exits without opening the editor.
2. Opens the editor (full-screen or step-by-step as above). Because the build
   ran, sidecars and images for all galleries exist.
3. On quit: if any sidecar was written (net of undo), runs an incremental
   `build()` with progress, otherwise prints "Nothing changed, site is up to
   date." Then the build summary.

`--build --clean` is passed through to the first build. Without `--build`,
`sidecar` behaves as today: generates missing sidecars for the chosen galleries,
no images, no site.

### Build progress events

`build()` takes an optional reporter in `BuildOptions`
(`onEvent?: (event: BuildEvent) => void`). Events, as a discriminated union in
`src/types.ts`, at least:

- `stage` — start/end of each pipeline stage (config, validate, sidecars,
  galleries, posts, pages, images, prune, render), with duration at the end
- `photo` — per processed photo: index, total, slug, from cache or not
- `notice`, `warning` — what today goes to `result.notices` / `result.warnings`,
  plus the scattered warnings below
- `pruned` — the removed image files

The direct `console.*` calls inside the pipeline go away and become events:
`image-cache.ts` (cache hits, renames), `build.ts` (pruned images), `config.ts`
(max_dimension below smallest breakpoint), `image-processing.ts` (photo smaller
than smallest breakpoint). `BuildResult` stays as it is, so `dev` and existing
tests keep working.

Two reporters:

- **Plain** (non-TTY, CI, `dev` for now): prints exactly today's lines in
  today's order (docs/cli.md examples stay true), so logs don't change.
- **Live** (TTY): an Ink view: one line per stage with spinner → `✓` and
  duration, a progress bar with `n/total` and the current photo during image
  processing, then warnings and the summary as plain lines that stay in the
  scrollback (Ink `<Static>`). Paths in warnings shown relative to the project.

`npm run build` uses the live reporter on a TTY, the plain one otherwise.

### Step-by-step editor (fallback)

The current clack flow, reorganised around a per-photo menu instead of a fixed
sequence:

```
◆ Photo 3 of 24 — ridge-at-dusk.jpg
│ [half-block preview, if any]
│ Fujifilm X-T5 · 2026-09-14 · 23mm · f/8 · 1/250s
│ Title: Ridge at dusk · Location: — · Caption: — · Tags: mountains
◆ What now?
│ ● Edit title / location / caption / tags / license
│ ○ Next photo   ○ Previous photo   ○ Jump to…   ○ Undo   ○ Quit
```

- One field edited at a time, saved right after (same undo stack and save logic
  as the full-screen editor).
- Location and tags use clack's `autocomplete` / `autocompleteMultiselect`
  (available in the installed `@clack/prompts` 1.1) with the same suggestion
  pool and spelling rules.
- No "Continue?" prompt.

### Code layout

Shared, plain `.ts`, unit-tested without a terminal:

- `src/sidecar-edit.ts` — extended: clearing fields, snapshot diff.
- `src/sidecar-session.ts` — session state: targets, filter, current photo,
  pending edits, save, undo stack. Used by both editors.
- `src/suggestions.ts` — pool by slug, preferred spelling, ranking, near-match
  hint.
- `src/terminal/capabilities.ts` — mode and preview detection, cell-size query.
- `src/terminal/image.ts` — fitting, Kitty placeholder transmit + cells, iTerm2
  sequence, half blocks (24-bit and 256). Replaces `renderAnsiImage`.
- `src/build-events.ts` (or in `types.ts`) + `src/reporters/plain.ts`.

Ink, `.tsx`:

- `src/tui/sidecar-app.tsx` and components (list, preview, fields, tag input,
  key bar), `src/tui/build-progress.tsx`.

Entry points: `src/sidecar-cli.ts` (arguments, mode choice, `--build`),
`src/cli.ts` (reporter choice).

### Dependencies and tooling

- `ink`, `react`, `@inkjs/ui` (dependencies); `@types/react`,
  `ink-testing-library` (devDependencies). `npm audit` must stay clean.
- tsconfig: `"jsx": "react-jsx"`. ESLint and Prettier globs include `.tsx`
  (`src/**/*.{ts,tsx}`, `test/**/*.{ts,tsx}`).
- **ADR-021: Ink as the terminal UI layer**: context, the three approaches,
  spike result, consequences (deps, `.tsx`, fallback rule).
- CI job names unchanged, so the "Protect Main" ruleset needs nothing.

### Tests

- Unit: suggestions (grouping, spelling choice, ranking, accents, near-match),
  session (save only changed keys, clear field, undo order, undo removes added
  suggestion), capabilities (env matrix → mode/preview), image fitting
  (portrait/square/panorama with ratios 2.0 and measured), escape-sequence
  builders (snapshot strings), plain reporter (same lines as today's output),
  `build()` emits events in order and no longer writes to the console.
- Ink components via `ink-testing-library`: navigation, field editing, autosave
  on leaving a photo, undo, filter, tag input, key bar, narrow terminal message.
  Preview rendered with `--preview=none`/half blocks in tests.
- `sidecar --build`: rebuild skipped when nothing changed; failed first build
  doesn't open the editor (with a stubbed `build`).
- Manual check in Ghostty (maintainer) for the real-image path and resize.

### Docs

- `docs/cli.md`: new sidecar section (both editors, keys, options), build
  progress, `--build`.
- `README.md` / `docs/getting-started.md` where they show the sidecar workflow.
- `CHANGELOG.md` entry under the next version.
- Close `obscura-5n0y` as part of this (its goals are covered), with a note that
  iTerm2/WezTerm/Windows Terminal are untested.

## Left to the builder

- Exact Ink component structure, state management (plain React state is enough),
  and file names within the layout above.
- How the iTerm2 overlay hooks into Ink's render cycle (the spike used a timer
  after render).
- Prefetching previews for neighbouring photos, preview cache size.
- Exact wording of messages, colours (stay calm; respect `NO_COLOR`).
