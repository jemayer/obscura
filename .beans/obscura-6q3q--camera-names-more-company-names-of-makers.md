---
# obscura-6q3q
title: 'Camera names: more company names of makers'
status: completed
type: bug
priority: normal
created_at: 2026-12-29T17:20:15Z
updated_at: 2026-12-29T17:21:07Z
---

## Problem

Some makers' company names still show in camera names: "OLYMPUS OPTICAL CO.,LTD C-2020Z", "CASIO COMPUTER CO.,LTD. EX-Z1000", "EASTMAN KODAK COMPANY KODAK DC210", "PENTAX RICOH IMAGING PENTAX K-3". Found by comparing src/camera-names.ts with the code in PR #3. Follow-up to obscura-3ui8.

## Todo

- [x] Add them to src/camera-names.ts, without changing names people typed themselves
- [x] Tests; check docs

## Summary of Changes

- Added: `OPTICAL CO.,LTD`, `COMPUTER CO.,LTD.` (with or without a space or the last dot), `RICOH IMAGING` after Pentax, and `COMPANY`, only after Kodak, so that names people typed stay as they are.
- "EASTMAN KODAK" isn't repeated before a model that starts with "KODAK".
- Sidecars are not changed: names are tidied only when shown.
- Docs: nothing to change, content-model.md describes the rule, not the list.
