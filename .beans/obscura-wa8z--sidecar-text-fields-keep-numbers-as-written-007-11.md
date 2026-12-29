---
# obscura-wa8z
title: 'Numbers in sidecar text fields: editor loses tags, 007 becomes 7'
status: completed
type: bug
priority: critical
created_at: 2026-12-26T16:05:22Z
updated_at: 2026-12-29T15:23:29Z
---

## Problem

YAML reads unquoted numbers in sidecars as numbers (obscura-c51x, obscura-m1r2). Reproduced 2026-12-29 in a scratch folder:

1. **The sidecar editor loses tags.** `asString`/`asStringArray` (src/sidecar-edit.ts) ignore numbers. With `tags: [1.10, 2024, berlin]` it sees only `berlin`; adding a tag and saving writes `berlin` and the new tag, the others are gone without a warning.
2. **The editor shows numbers as empty fields.** `title: 1984` looks empty and matches the "missing title" filter. From reading the code: undo after an edit writes the empty value back, not `1984`.
3. **Saving respells values nobody touched.** `writeSidecarEdits` writes the whole document again: editing only the caption turned `title: 007` into `title: 7`; `iso: 0100` became `100`, `camera: 0x1F` became `0x1f`. Decimals survive (`2.80`, `50.0`, `[1.10]`).
4. **The build respells names:** `title: 007` → "7", `tags: [1.10]` → "1.1", `camera: 0x1F` → "31". `title: 1984` and `tags: [2024]` are fine.
5. **Numbers from a sidecar are shown unrounded:** `focal_length: 8.23423451` would show as 8.23423451mm. EXIF values are rounded to 2 decimals when read (src/exif.ts), sidecar values never.

The original text is available: `parseDocument(...).get('title', true).source` gives "007", `getIn(['tags', 0], true).source` gives "1.10".

## Scope

- **Kept as typed:** title, caption, location, tags, photographer, license, camera. Names and free text.
- **As today:** lens and shutter speed. A plain number there is a measurement: `lens: 50.0` shows "50", not "50.0". The editor should show them too (it ignores plain numbers now).
- **Rounded to 2 decimals, for display only:** `focal_length` and `aperture` from a sidecar, on the site and in the editor's info line. Never changed in the file.
- `iso`, GPS and `listed` stay as they are.
- No warnings (maintainer, obscura-m1r2): a number is legitimate in most fields.

## Todo

- [x] One shared way to read text fields as typed, for build (src/metadata.ts) and editor (src/sidecar-edit.ts)
- [x] Editor: show number values, keep numeric tags when saving, undo restores them
- [x] Editor: saving leaves the values of untouched fields as written
- [x] Round `focal_length` and `aperture` from a sidecar for display
- [x] Tests, build: `title: 007`, `tags: [1.10]`, `lens: 50.0` → "50", `focal_length: 8.23423451` → 8.23
- [x] Tests, editor: numeric title and tags are shown; adding a tag keeps `1.10` and `2024`; editing the caption keeps `title: 007`; undo
- [x] Docs: docs/content-model.md, the paragraph on values YAML reads as numbers

## Design

docs/superpowers/specs/2026-12-29-sidecar-values-as-typed-design.md and docs/adr/ADR-023-sidecar-values.md. Where they go further than the scope above (values that cannot be read, text-only saves), they apply.

## Summary of Changes

- `src/sidecar-values.ts` is the only reader of sidecar values, for build, `validate` and both editors. Names, texts and tags stay as typed; `50mm`, `f/2.8` and `ISO 200` are understood; `src/measurements.ts` holds the only rounding.
- The editor changes only the text of the edited field (`src/yaml-edit.ts`, shared with `src/config-edit.ts`) and checks the result before writing. It refuses to change a field it can't read.
- Values of the wrong kind, such as `tags: street, berlin`, warn in the build and `validate` instead of vanishing.
- Checked on a scratch copy of coma.photography: 2009 built files identical to `main` apart from build time and version; 1914 saves with undo over all 319 sidecars, only the edited field changed each time; problem cases tried in both editors.
- Undo restores the value, but the quotes around it in the file may differ.

- Added after review: an unreadable `date` warns too; `f/.95`, `ƒ/2.8` and a decimal comma (`2,8`) are understood.
- WONTFIX for now (maintainer, 2026-12-29): a sidecar changed by hand while the editor is open is not noticed.

- WONTFIX for now (maintainer, 2026-12-29), rare and without loss of field values: some hand-written formats are refused when saving (such as a last value with `|+`, where undo can get stuck too); a comment after the last tag can move; a comment next to a removed field or after `caption: |` goes with it. The docs advise to keep comments at the top of a sidecar.
