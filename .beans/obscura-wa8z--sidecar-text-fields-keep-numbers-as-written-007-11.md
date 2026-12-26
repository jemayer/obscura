---
# obscura-wa8z
title: Sidecar text fields keep numbers as written (007, 1.10)
status: todo
type: bug
priority: low
created_at: 2026-12-26T16:05:22Z
updated_at: 2026-12-26T16:05:22Z
---

## Problem

YAML reads unquoted numbers in sidecars as numbers and respells them before Obscura turns them into text (obscura-c51x, obscura-m1r2). Checked 2026-12-26 with the `yaml` package:

- `title: 007` → "7"
- `tags: [1.10]` → "1.1"
- `lens: 50.0` → "50"
- `camera: 0x1F` → "31"

Quoting the value keeps it, but users won't know. The original text is still available: `parseDocument(...).get('title', true).source` gives "007", `getIn(['tags', 0], true).source` gives "1.10".

The sidecar editor (src/sidecar-edit.ts, `asString`/`asStringArray`) has a related gap: it shows number values (`title: 1984`, `tags: [2024]`) as empty fields.

No warnings wanted (maintainer, obscura-m1r2): a number is legitimate in most fields (tags, titles, shutter speeds).

## Todo

- [ ] Build: text fields of a sidecar use the scalar's source text (src/metadata.ts, loadSidecar/text)
- [ ] Editor: show and keep number values as written (src/sidecar-edit.ts)
- [ ] Tests: `title: 007`, `tags: [1.10]` in build and editor
