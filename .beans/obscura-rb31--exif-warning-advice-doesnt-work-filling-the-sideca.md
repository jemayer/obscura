---
# obscura-rb31
title: 'EXIF warning advice doesn''t work: filling the sidecar keeps the warning'
status: todo
type: bug
created_at: 2026-12-26T14:54:46Z
updated_at: 2026-12-26T14:54:46Z
---

## Problem

`npm run build -- --with-warnings` lists photos with incomplete EXIF and says: "Tip: fill in the missing fields in the corresponding sidecar YAML files." (src/exif.ts:222). Following the tip changes nothing: the check (`collectIssues`, src/exif.ts:~133) only looks at the photo's own EXIF, so the warning stays even with `lens:` filled in.

Reproduced 2026-12-26 on the example site: `sample-02` (RICOH GR III, which writes no LensModel) with `lens: GR LENS 18.3mm F2.8` in its sidecar still gives "⚠ 1 photo with incomplete EXIF data". A fresh `npm run init && npm run build` shows this warning to every new user.

## Decide

- Either the check also counts what the sidecar provides (warning disappears once camera/lens/date are in the sidecar), or the tip says what is really meant (the data is shown from the sidecar; the warning is about the file's EXIF).
- The first fits the tip and the maintainer's site (91 photos, mostly "no lens info" on fixed-lens cameras).

## Todo

- [ ] Decide which side changes
- [ ] Test: a photo without LensModel but with `lens` in its sidecar
- [ ] Update docs/cli.md (warnings section) if behaviour changes
