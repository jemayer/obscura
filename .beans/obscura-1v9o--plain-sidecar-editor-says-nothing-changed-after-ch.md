---
# obscura-1v9o
title: Plain sidecar editor says "Nothing changed." after changing only a gallery
status: completed
type: bug
priority: normal
created_at: 2026-12-28T13:50:05Z
updated_at: 2026-12-28T13:57:03Z
---

Found in the review of PR #91 (obscura-qtes).

With `npm run sidecar -- --plain`: hide or show a gallery, then quit without editing a photo. The editor ends with "Done. Nothing changed.", although `galleries.yaml` was changed. The last line in `src/sidecar-plain.ts` only looks at changed photos. The summary after it (`src/sidecar-flow.ts`) already counts gallery changes.

- [x] The closing line takes gallery changes into account
- [x] Hiding a gallery and showing it again still counts as nothing changed
- [x] Test for both

## Summary of Changes

The plain editor ends with "Done. Your changes are saved." when only a gallery changed. Hiding a gallery and showing it again still counts as nothing changed.
