# Sidecar values stay as typed: design

Ticket: obscura-wa8z. Approved 2026-12-29. Decision record: [ADR-023](../../adr/ADR-023-sidecar-values.md).

## Why

The sidecar editor can delete tags. With `tags: [1.10, 2024, berlin]` it sees only `berlin`; adding a tag and saving writes `berlin` and the new tag, without a warning. Two causes:

- **Two readers.** `src/metadata.ts` (build) and `src/sidecar-edit.ts` (editor) interpret the same file by different rules. The build turns YAML's numbers back into text (`007` → 7); the editor drops everything that isn't text, so `title: 1984` looks empty, matches "missing title", and undo restores an empty title.
- **Saving rewrites the whole file.** Editing only the caption turns `title: 007` into `title: 7` and `0x1F` into `0x1f`, and Windows line endings are lost.

## Goals

- The site and the editor show names and free text as typed; the editor writes what the user sees.
- Saving changes the edited fields and nothing else in the file.
- One place interprets sidecar values, one function rounds.
- Builds never change an existing sidecar (already so, ADR-010; now tested).

**Non-goals:** judging whether a value makes sense (obscura-m1r2); a warning for numbers in text fields (same); the double "s" of long exposures (obscura-yai2, next); rewriting existing sidecars; noticing that a sidecar was changed by hand while the editor is open.

## Approaches

1. **Patch each place:** smallest change, but keeps two sets of rules, the cause of this bug.
2. **One reader, still write the whole file:** fixes reading; every save can still reformat what nobody touched.
3. **One reader, change only the edited text (chosen by the maintainer, 2026-12-29):** more work, but untouched fields can't change. `galleries.yaml` is already edited this way (ADR-022).

## Design

### Reading: `src/sidecar-values.ts` (new)

A pure function from the sidecar's text to typed, readonly values. The build and the editor both use it; neither looks at YAML values itself. EXIF and site defaults are still merged in `src/metadata.ts`.

| Fields | Rule | Example |
|---|---|---|
| title, caption, location, photographer, camera, license, each tag | as typed | `007` → "007", `1.10` → "1.10", `0x1F` → "0x1F" |
| lens, shutter speed | a plain number is a measurement, as today; text as typed | `50.0` → "50" |
| focal length, aperture | number, rounded to 2 decimals | `8.23423451` → 8.23 |
| ISO, GPS | number, not rounded, as today | |
| date, listed | as today (`src/dates.ts`, `parseListed`) | |

- Empty, `~` and `null` mean "not given", as today. Quoted text is the text inside the quotes.
- A quoted number in a number field (`iso: "200"`) counts as that number.
- **The usual photographic notation is understood** (maintainer, 2026-12-29), because themes add the unit themselves. Upper or lower case and spaces don't matter:

  | Field | Also read | As |
  |---|---|---|
  | focal length | `50mm`, `50 mm` | 50 |
  | aperture | `f/2.8`, `f2.8` | 2.8 |
  | ISO | `ISO 200` | 200 |

  The file keeps what was typed. Shutter speed is text; its unit belongs to obscura-yai2.
- **Values that can't be read** are reported by field, never dropped silently: a list or mapping where text is expected, `tags` that isn't a list (`tags: street, berlin`), a tag that isn't text (`- Berlin: Mitte`), other text in a number field (`focal_length: wide`). `listed` keeps its own warning.

### Rounding

One function rounds to 2 decimals. It is called where a value enters Obscura: in `src/exif.ts`, replacing the two copies there, and in the reader. Themes and editor don't round. The file keeps its own number.

### Saving: `src/yaml-edit.ts` (new)

The text-editing part of `src/config-edit.ts` moves here and is shared: set a key, remove a key, everything else byte for byte as it was. It works on text only and never touches files, so the `allow_config_edits` guard stays in `config-edit.ts` (ADR-022).

`writeSidecarEdits` uses it for each changed field, then checks the result before writing: it must parse, the edited fields must read back as what the editor shows, and every other field must have the same source text as before. Comparing parsed values isn't enough: `007` and `7` are equal as numbers. If the check fails, nothing is written and the editor shows its usual `Could not save …`.

- YAML needs quotes for text that looks like something else, so an edited `007` is saved as `"007"`.
- Undo restores the value, possibly with quotes added, not the original bytes.
- Changing tags replaces the whole list, as today: it is written one tag per line, and comments inside the list are lost.
- Must work with: comments, Windows line endings, no final line break, a missing key, an empty or comment-only file, values over several lines.

### When a value can't be read

- **Build and `validate`** warn, naming file and field, with a detail saying how to write it. The build continues: the readable tags are used, and for other fields EXIF or the default fills in.
- **Both editors** show what they can read and a note that the field can't be changed here. They refuse to change that field, including by copying from the previous photo; other fields still save. `listed` stays the exception: any change replaces it.

## Behaviour changes for users

- `title: 007`, `tags: [1.10]` and `camera: 0x1F` show as typed. The page address of such a tag changes with it.
- Hand-written focal lengths and apertures with more than 2 decimals show rounded.
- `focal_length: 50mm` and `aperture: f/2.8` show as "50mm" and "f/2.8", no longer "50mmmm" and "f/f/2.8". Other text in a number field warns, and the photo's EXIF value is used.
- New warnings for tags the build used to ignore.

## Testing

**Automated**

- Reader: every row of both tables, every unreadable case.
- Build and editor agree on the same set of sidecars.
- Editor: numeric title and tags are shown; adding a tag keeps `1.10` and `2024`; editing the caption leaves every other byte; undo; filters; refusal, in both editors.
- Text editing: every "must work with" case; existing `galleries.yaml` tests pass unchanged.
- A build leaves existing sidecars byte for byte as they were.

**On a scratch copy of coma.photography** (319 sidecars, none with these cases today)

- Build with the old and the new code: same HTML apart from build time and version; no sidecar changed.
- In a script, edit and undo each editable field in every sidecar: after each step only that field differs.
- Add the problem cases to a few sidecars, then go through both editors and look at the built pages.

## Docs

`docs/content-model.md` (numbers, units, rounding, how to write tags), `docs/sidecar-editor.md` (saving, fields that can't be changed), `CLAUDE.md` (sidecars are read and written only through these modules), changelog as part of the release.

## Left to the builder

Function and type names, exact message texts (following CONTRIBUTING.md, "Build Output"), where the note appears in the full-screen editor, and where `parseListed` lives.
