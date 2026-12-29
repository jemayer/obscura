---
# obscura-wa8z
title: 'Numbers in sidecar text fields: editor loses tags, 007 becomes 7'
status: in-progress
type: bug
priority: critical
created_at: 2026-12-26T16:05:22Z
updated_at: 2026-12-29T13:46:08Z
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

- [ ] One shared way to read text fields as typed, for build (src/metadata.ts) and editor (src/sidecar-edit.ts)
- [ ] Editor: show number values, keep numeric tags when saving, undo restores them
- [ ] Editor: saving leaves the values of untouched fields as written
- [ ] Round `focal_length` and `aperture` from a sidecar for display
- [ ] Tests, build: `title: 007`, `tags: [1.10]`, `lens: 50.0` → "50", `focal_length: 8.23423451` → 8.23
- [ ] Tests, editor: numeric title and tags are shown; adding a tag keeps `1.10` and `2024`; editing the caption keeps `title: 007`; undo
- [ ] Docs: docs/content-model.md, the paragraph on values YAML reads as numbers

## Design

docs/superpowers/specs/2026-12-29-sidecar-values-as-typed-design.md and docs/adr/ADR-023-sidecar-values.md. Where they go further than the scope above (values that cannot be read, text-only saves), they apply.
