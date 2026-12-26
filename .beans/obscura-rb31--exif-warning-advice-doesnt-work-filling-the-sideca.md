---
# obscura-rb31
title: 'EXIF warning advice doesn''t work: filling the sidecar keeps the warning'
status: completed
type: bug
priority: normal
created_at: 2026-12-26T14:54:46Z
updated_at: 2026-12-26T15:38:36Z
---

## Problem

`npm run build -- --with-warnings` lists photos with incomplete EXIF and says: "Tip: fill in the missing fields in the corresponding sidecar YAML files." (src/exif.ts:222). Following the tip changes nothing: the check (`collectIssues`, src/exif.ts:~133) only looks at the photo's own EXIF, so the warning stays even with `lens:` filled in.

Reproduced 2026-12-26 on the example site: `sample-02` (RICOH GR III, which writes no LensModel) with `lens: GR LENS 18.3mm F2.8` in its sidecar still gives "⚠ 1 photo with incomplete EXIF data". A fresh `npm run init && npm run build` shows this warning to every new user.

## Decide

- Either the check also counts what the sidecar provides (warning disappears once camera/lens/date are in the sidecar), or the tip says what is really meant (the data is shown from the sidecar; the warning is about the file's EXIF).
- The first fits the tip and the maintainer's site (91 photos, mostly "no lens info" on fixed-lens cameras).

## Todo

- [x] Decide which side changes
- [x] Test: a photo without LensModel but with `lens` in its sidecar
- [x] Update docs/cli.md (warnings section) if behaviour changes

## Summary of Changes

- A photo is warned about for incomplete EXIF only when date, camera or lens is missing from both the file and its sidecar, so the tip "fill in the missing fields in the corresponding sidecar YAML files" works. Wording unchanged; files without usable EXIF keep their `no EXIF data` / `corrupt EXIF` label while anything is missing.
- The check runs in gallery loading on the merged metadata (`exifWarningAfterMerge` in src/exif.ts): no extra reads. Sidecar generation no longer reports EXIF warnings (one EXIF read fewer for new photos). `npm run validate` follows automatically.
- Side effect: a placeholder EXIF date (0000:00:00, 1970-01-01) now counts as missing, as it already did on the site.
- Example site: `sample-02` had a blank `lens:`; filled with the GR III's fixed lens, so a fresh init builds without an EXIF warning.
- Tests: unit tests for the decision, gallery tests (no EXIF + full/partial sidecar, real EXIF without lens + sidecar lens), build test. Docs: docs/cli.md, PRD.
