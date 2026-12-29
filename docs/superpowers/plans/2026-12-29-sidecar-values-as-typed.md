# Sidecar Values Stay as Typed: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and editor read sidecars through one module that keeps text as typed, and the editor changes only the text of the fields that were edited.

**Architecture:** `src/sidecar-values.ts` turns a sidecar's text into typed values; `src/metadata.ts` merges them with EXIF, `src/sidecar-edit.ts` shows them. `src/measurements.ts` holds the only rounding and unit rules. `src/yaml-edit.ts`, taken out of `src/config-edit.ts`, replaces one key's text and leaves the rest.

**Tech Stack:** TypeScript strict, `yaml` 2.9, Ink, @clack/prompts, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-29-sidecar-values-as-typed-design.md`, ADR-023. Ticket obscura-wa8z, branch `fix/sidecar-numbers-as-written`.

## Global Constraints

- No `any`; `.js` extensions in imports; readonly types; no new dependency.
- Builds never change an existing sidecar.
- Never build or edit in `site/` or `~/Code/homepages/*`: fixtures and scratch copies only.
- No warning for a number in a text field.
- `src/yaml-edit.ts` works on text only and never touches files. Everything below `site/config/` still goes through `src/config-edit.ts` (ADR-022).
- Every commit: the `verify` skill first, `[obscura-wa8z]` in the subject, a `Docs:` line, the attribution line. No push.

## Review Focus

1. A sidecar with a YAML error, edited in the editor: save refused, file unchanged. (Task 5)
2. A caption over several lines (`|`, `>` or folded quotes) next to an edited title: caption bytes unchanged. (Task 4)
3. The hidden or licensed photo whose only key is removed: an empty but valid sidecar. (Task 4)
4. Text that YAML would read as something else, typed in the editor (`007`, `true`, `null`, `~`, `# 1`, `a: b`): reads back exactly as typed. (Task 5)
5. `p` (copy from previous) when either photo's tags can't be read: location is copied, tags are left alone. (Task 6)

---

### Task 1: Measurements in one place

**Files:** Create `src/measurements.ts`, `test/measurements.test.ts`. Modify `src/exif.ts` (`buildExifData`).

**Interfaces, produces:**

```ts
export type NumberField = 'focal_length' | 'aperture' | 'iso' | 'gps_lat' | 'gps_lon';
/** Two decimals: 8.23423451 → 8.23. The only rounding of photo values. */
export function roundMeasurement(value: number): number;
/** A number field as typed; undefined when it isn't one. Rounds focal length and aperture. */
export function readMeasurement(field: NumberField, value: string | number): number | undefined;
```

- [ ] **Step 1: Failing test**, with `it.each` over `[field, input, expected]`:

```ts
['focal_length', 50, 50], ['focal_length', '50', 50], ['focal_length', '50mm', 50],
['focal_length', '50 MM', 50], ['focal_length', 8.23423451, 8.23], ['focal_length', '8.23423451mm', 8.23],
['aperture', 'f/2.8', 2.8], ['aperture', 'F2.8', 2.8], ['aperture', 'f / 2.8', 2.8], ['aperture', 1.7999, 1.8],
['iso', 'ISO 200', 200], ['iso', 'iso200', 200], ['iso', '200', 200],
['gps_lat', 52.520008123, 52.520008123], ['gps_lon', '-13.4', -13.4],
['focal_length', 'wide', undefined], ['focal_length', '24-70mm', undefined], ['focal_length', 'f/2.8', undefined],
['aperture', '50mm', undefined], ['gps_lat', '52mm', undefined], ['iso', '', undefined], ['iso', Infinity, undefined],
```

- [ ] **Step 2:** `npx vitest run test/measurements.test.ts` fails: module not found.
- [ ] **Step 3:** Implement. In `src/exif.ts` replace both `Math.round(… * 100) / 100` with `roundMeasurement`.
- [ ] **Step 4:** `npx vitest run test/measurements.test.ts test/exif.test.ts` passes; `grep -rn "\* 100) / 100" src` finds only `measurements.ts`.
- [ ] **Step 5:** Commit `refactor(metadata): one place for rounding and units`.

### Task 2: The sidecar reader

**Files:** Create `src/sidecar-values.ts`, `test/sidecar-values.test.ts`.

**Interfaces, consumes:** `readMeasurement`. **Produces:**

```ts
export type SidecarTextField = 'title' | 'location' | 'caption' | 'photographer' | 'camera' | 'lens' | 'license' | 'shutter_speed';
export type SidecarField = SidecarTextField | NumberField | 'tags';
export interface UnreadableValue { readonly field: SidecarField; /** As written, on one line. */ readonly value: string }
export interface SidecarValues {
  readonly title: string; readonly location: string; readonly caption: string; // '' = not given
  readonly tags: readonly string[];                                            // the readable ones
  readonly photographer?: string; readonly camera?: string; readonly lens?: string;
  readonly license?: string; readonly shutter_speed?: string;                  // absent when blank
  readonly date?: Date;                                                        // parsePhotoDate
  readonly focal_length?: number; readonly aperture?: number; readonly iso?: number;
  readonly gps_lat?: number; readonly gps_lon?: number;
  readonly listed: boolean | 'invalid'; readonly listedValue: unknown;
  readonly unreadable: readonly UnreadableValue[];
}
/** undefined: empty file. Throws on a YAML error, and when there are no fields. */
export function parseSidecar(content: string): SidecarValues | undefined;
/** The build's and validate's warning. */
export function unreadableValueWarning(sidecarPath: string, value: UnreadableValue): Message;
export function parseListed(value: unknown): boolean | 'invalid'; // moved from metadata.ts
```

Rules the signature doesn't show:

- Use `parseDocument`, throw `doc.errors[0]`; not a mapping: `Error('No fields found, expected lines like "title: …"')`, the text used today.
- As typed: for a plain scalar that YAML read as number or boolean, the node's `source`; any other scalar, its value; null, ''. Aliases are resolved first.
- `lens` and `shutter_speed`: a number becomes `String(value)`.
- An empty tag (`- `) is skipped, not reported. All unreadable tags of a photo make one `UnreadableValue`.
- Warning text: `<path>: <field> "<value>" can't be read.` Detail by kind: tags `Write tags as a list, one per line: "- street". A tag with a colon needs double quotes.`; text `Write plain text, in double quotes if it has a colon or a bracket.`; number `Write a number, for example focal_length: 50.` (with the field's own name; examples: aperture 2.8, iso 200, gps_lat 52.52, gps_lon 13.4).

- [ ] **Step 1: Failing tests**

```ts
const read = (yaml: string) => { const v = parseSidecar(yaml); if (!v) throw new Error('empty'); return v; };

it.each([['007','007'],['1.10','1.10'],['0x1F','0x1F'],['1984','1984'],['1e3','1e3'],['true','true'],['"007"','007'],['~',''],['null',''],['','']])
  ('title: %s reads as "%s"', (typed, expected) => { expect(read(`title: ${typed}\n`).title).toBe(expected); });
// the same '007' case for location, caption, photographer, camera, license
it('keeps tags as typed', …)            // tags: [1.10, 2024, berlin] → ['1.10','2024','berlin'], unreadable []
it('reads lens and shutter speed as measurements', …) // lens: 50.0 → '50'; shutter_speed: 2.0 → '2'; lens: "50.0 mm" → '50.0 mm'
it('reads units and rounds', …)         // focal_length: 50mm → 50; aperture: f/2.8 → 2.8; iso: ISO 200 → 200; focal_length: 8.23423451 → 8.23
it('resolves an alias', …)              // title: &t 007 / caption: *t → caption '007'
it('ignores a comment after the value', …) // title: 007 # note → '007'
it.each(['tags: street, berlin', 'title: [a, b]', 'title: {a: b}', 'focal_length: wide', 'iso: true'])('reports %s', …)
it('reports a tag that is a mapping and keeps the others', …) // "- Berlin: Mitte", "- street" → tags ['street'], one unreadable for 'tags'
it('is undefined for an empty or comment-only file', …)
it('throws on a YAML error, and on a file without fields', …) // 'title: "a', '- a'
it('does not warn about listed twice', …) // listed: "false" → listed 'invalid', listedValue 'false', unreadable []
```

- [ ] **Step 2:** They fail: module not found.
- [ ] **Step 3:** Implement; move `parseListed` here and update its imports in `src/config.ts`, `src/sidecar-edit.ts`, `src/metadata.ts`.
- [ ] **Step 4:** `npx vitest run test/sidecar-values.test.ts` passes; so does `npm run typecheck`.
- [ ] **Step 5:** Commit `feat(sidecar): one reader for sidecar values`.

### Task 3: The build uses the reader

**Files:** Modify `src/metadata.ts`, `src/gallery.ts`, `src/build.ts` (step 6), `src/validate-content.ts` (step 4), `docs/content-model.md`, `docs/product/PRD.md` (table of errors and warnings). Test `test/metadata.test.ts`, `test/gallery.test.ts`, `test/validate-content.test.ts`; create `test/helpers/sidecar.ts`.

**Interfaces, consumes:** `parseSidecar`, `SidecarValues`, `unreadableValueWarning`. **Produces:**

```ts
mergeMetadata(exif: ExifData, sidecar: SidecarValues | undefined, defaultLicense?: string, defaultPhotographer?: string): PhotoMetadata
LoadedMetadata.unreadable: readonly UnreadableValue[]
LoadGalleriesResult.valueWarnings: readonly { readonly path: string; readonly value: UnreadableValue }[]
// test/helpers/sidecar.ts: stringifies and parses, so the merge tests keep their object literals
export function sidecarOf(fields: Record<string, unknown>): SidecarValues
```

`RawSidecar`, `text`, `textList`, `isSidecar` and `parseYaml` disappear from `metadata.ts`. `build.ts` and `validate-content.ts` report `valueWarnings` right after `listedWarnings`.

- [ ] **Step 1:** Wrap the sidecar objects in `test/metadata.test.ts` with `sidecarOf`. Expected values stay, except where the spec changes them. Add failing tests:

```ts
it('shows names as typed in a build', …)  // fixture sidecar: title: 007, tags [1.10], lens: 50.0, focal_length: 50mm, aperture: f/2.8
// page contains '007', '50mm', 'f/2.8'; not '50mmmm', not 'f/f/2.8'; dist/tags has a page for "1.10", named by slugifyTag('1.10')
it('uses EXIF when a number field cannot be read', …) // focal_length: wide, EXIF 35 → 35, one valueWarning
it('leaves existing sidecars byte for byte', …) // content with CRLF, 007, 0x1F, comments; compare Buffers before and after build
it('validate warns about tags that are not a list', …) // 'tags "street, berlin" can\'t be read.'
```

- [ ] **Step 2:** The new tests fail. **Step 3:** Implement. **Step 4:** `npm test` passes.
- [ ] **Step 5: Docs.** `content-model.md`: replace the paragraph on values YAML reads as numbers (as typed; lens and shutter speed as numbers; units; rounding for display only; how to write tags; what warns), and the type column where units are allowed. PRD: a **Warning** row for a value that can't be read.
- [ ] **Step 6:** `verify` skill with all themes. Commit `fix(metadata): keep names and tags as typed, understand 50mm and f/2.8`.

### Task 4: Shared text editing

**Files:** Create `src/yaml-edit.ts`, `test/yaml-edit.test.ts`. Modify `src/config-edit.ts`. `test/config-edit.test.ts` stays unchanged.

**Interfaces, produces:**

```ts
export type YamlValue = string | boolean | readonly string[];
/** `map` is a mapping node of `text`; null when `text` has none yet (empty or only comments). */
export function setKey(text: string, map: YAMLMap | null, key: string, value: YamlValue): string;
export function removeKey(text: string, map: YAMLMap, key: string): string;
/** `after` parses, and all top-level keys except `keys` have the same order and source text as in `before`. */
export function onlyKeysChanged(before: string, after: string, keys: readonly string[]): boolean;
```

Move `span`, `lineStart`, `lineEnd`, `pairEnd` here. `editListed` finds the gallery's mapping, then calls `setKey(…, 'listed', false)` or `removeKey`; the check in `setGalleryListed` stays.

- A new value is written with `stringify({ [key]: value }, { lineWidth: 0 })`, indented like its mapping and with the file's line endings; a list goes one item per line, and `[]` stays `[]`.
- A comment after a one-line value stays. A missing key goes after the last one.
- Removing the only key of a top-level mapping leaves the rest of the file (comments); in a list item it throws, as today.

- [ ] **Step 1: Failing tests**, comparing whole strings:

```ts
'title: 007 # note\ncamera: 0x1F\n'  set title 'Red'          → 'title: Red # note\ncamera: 0x1F\n'
'title: 007\ncaption: old\n'         set caption 'new'        → 'title: 007\ncaption: new\n'
'title: a\r\ncaption: b\r\n'         set tags ['x','1.10']    → 'title: a\r\ncaption: b\r\ntags:\r\n  - x\r\n  - "1.10"\r\n'
'title: a'                           set listed false         → 'title: a\nlisted: false'
''                                   set title 'A'            → 'title: A\n'
'# mine\n'                           set title 'A'            → '# mine\ntitle: A\n'
'title:\ncaption: b\n'               set title 'A'            → 'title: A\ncaption: b\n'
'tags: [1.10, a]\nlens: 50.0\n'      set tags ['1.10','a','b'] → 'tags:\n  - "1.10"\n  - a\n  - b\nlens: 50.0\n'
'tags:\n  - a\n  - b\nlens: x\n'     set tags []              → 'tags: []\nlens: x\n'
'title: a\ncaption: |\n  one\n  two\nlens: x\n' set title 'b' → only the title line differs
'title: a\ncaption: |\n  one\n  two\nlens: x\n' set caption 'c' → 'title: a\ncaption: c\nlens: x\n'
'{title: a, lens: x}\n'              set title 'b'            → '{title: b, lens: x}\n'
'# mine\nlicense: X\n'               remove license           → '# mine\n'
onlyKeysChanged('title: 007\ncaption: a\n', 'title: 7\ncaption: b\n', ['caption']) → false
onlyKeysChanged('title: 007\ncaption: a\n', 'title: 007\ncaption: b\n', ['caption']) → true
```

- [ ] **Step 2:** They fail. **Step 3:** Implement. **Step 4:** `npx vitest run test/yaml-edit.test.ts test/config-edit.test.ts` passes.
- [ ] **Step 5:** Commit `refactor(config): share the text-preserving YAML edits`.

### Task 5: The editor reads and saves safely

**Files:** Modify `src/sidecar-edit.ts`, `src/sidecar-session.ts`, `CLAUDE.md`. Test `test/sidecar-edit.test.ts`, `test/sidecar-session.test.ts`.

**Interfaces, consumes:** Tasks 2 and 4. **Produces:**

```ts
SidecarSnapshot.unreadable?: readonly UnreadableValue[]     // absent when there are none
/** Fields of this photo the editor must not change. */
export function blockedFields(state: SessionState, index: number): ReadonlySet<SidecarField>; // sidecar-session.ts
```

- `loadSidecarSnapshot` maps `parseSidecar`'s result; `asString` and `asStringArray` disappear.
- `writeSidecarEdits` keeps its signature. It reads the file, throws `<field> can't be changed here: fix it in the file` when an edited field is unreadable there, applies the edits as text, and before writing checks `onlyKeysChanged` and that `parseSidecar` of the new text returns the edited values. A failed check throws `could not change <fields> safely; edit the file by hand`. All of this comes before the write.
- `setPending` drops edits to blocked fields, so typing, copying and undo are all covered. `listed` is never blocked.

- [ ] **Step 1: Failing tests**

```ts
it('shows numbers as typed', …)              // title: 007, tags [1.10, 2024], lens: 50.0 → '007', ['1.10','2024'], '50'
it('adding a tag keeps the numeric ones', …) // [1.10, 2024, berlin] + new → reads back all four
it('editing the caption changes nothing else', …) // CRLF, comments, title: 007, camera: 0x1F, iso: 0100: only the caption line differs
it.each(['007', 'true', 'null', '~', '# 1', 'a: b', ' x', "it's \"it\"", 'two\nlines', 'München – 日本'])('reads back %j as typed', …) // as title and as tag
it('undo restores 007 as text', …)           // save title, undoLast, parseSidecar(file).title === '007'
it('refuses unreadable tags, file unchanged', …) // tags: street, berlin
it('still saves other fields next to unreadable tags', …)
it('refuses a sidecar with a YAML error, file unchanged', …)
it('setPending ignores blocked fields', …)
it('build and editor agree', …) // for a table of sidecars: snapshot and mergeMetadata({}, …) give the same title, tags, location, caption, focal_length, aperture
```

- [ ] **Step 2:** They fail. **Step 3:** Implement. **Step 4:** `npm test` passes.
- [ ] **Step 5:** `CLAUDE.md`, Conventions: sidecar values are read only through `src/sidecar-values.ts`, and written as text through `src/yaml-edit.ts` (ADR-023).
- [ ] **Step 6:** Commit `fix(sidecar): the editor keeps numeric tags and untouched fields`.

### Task 6: Both editors say what they can't change

**Files:** Modify `src/tui/sidecar-app.tsx`, `src/tui/tag-field.tsx`, `src/tui/license-field.tsx`, `src/sidecar-plain.ts`, `docs/sidecar-editor.md`. Test `test/tui-sidecar-app.test.tsx`, `test/tui-components.test.tsx`, `test/sidecar-plain.test.ts`, `test/sidecar-plain-session.test.ts`.

**Interfaces, consumes:** `blockedFields`. **Produces:** optional `hint?: string` on `TagField` and `LicenseField`, shown like `TextField`'s.

- Hint on a blocked field: `can't be read, fix it in the file`. Trying to edit it sets the status `Can't change <field> here: fix it in <sidecar file name>`.
- `copyPrevious` leaves out a field that is blocked on either photo. Status: `Copied location from the previous photo (tags can't be read)`, or the other way round; nothing copied: `Nothing copied: location and tags can't be read`.
- `--plain`: the menu hint of a blocked field is the same text; choosing it logs the status text as a warning and returns to the menu.

- [ ] **Step 1:** Failing tests: hint shown; typing in blocked tags leaves the file unchanged and sets the status; `p` with unreadable tags on the previous and on the current photo; the `--plain` menu hint and refusal; the `missing title` filter leaves out `title: 1984`.
- [ ] **Step 2:** They fail. **Step 3:** Implement. **Step 4:** `npm test` passes.
- [ ] **Step 5: Docs.** `sidecar-editor.md`: "Saving and undo" (only the edited field's text changes; quotes around numbers; undo restores the value, not its quoting; tag lists are rewritten whole), and fields that can't be changed, also under troubleshooting.
- [ ] **Step 6:** `verify` skill, with both editors run in its scratch folder. Commit `fix(sidecar): show which fields the editor can't change`.

### Task 7: Proof on coma.photography, and the ticket

**Files:** Scripts in the scratchpad only. Modify the ticket.

- [ ] **Step 1:** Make two copies of the clone with `cp -c -R`: `old` on `origin/main`, `new` on this branch (fetched from this checkout). `npm ci` in both. Record SHA-256 of all sidecars, there and in the real site.
- [ ] **Step 2:** `npm run build` in both. `diff -r` of the two `dist/`, with version, commit and build time replaced: no other difference. Sidecar hashes unchanged in both.
- [ ] **Step 3:** Script over all 319 sidecars in `new`, for title, location, caption, tags, license and listed: save a changed value, check that the text of every other key is unchanged; undo, check that all values equal the original. Expected: 0 failures. Print files and saves checked.
- [ ] **Step 4:** In `new`, add to six sidecars: `title: 007`; `tags: [1.10, 2024, berlin]`; `focal_length: 50mm` with `aperture: f/2.8`; `focal_length: 8.23423451`; `tags: street, berlin`; Windows line endings. Use both editors on them (add a tag, edit a caption, `p`, `u`), then build. Check the files with `diff`, and look at the pages and warnings.
- [ ] **Step 5:** The real site's hashes equal those from step 1.
- [ ] **Step 6:** `verify` skill. Tick the ticket's todos, add `## Summary of Changes`, set it to completed. Commit `chore(beans): complete obscura-wa8z`. Suggested PR title: `fix(sidecar): keep values as typed and never lose tags [obscura-wa8z]`.
