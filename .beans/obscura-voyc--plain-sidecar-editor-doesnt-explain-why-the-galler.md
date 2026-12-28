---
# obscura-voyc
title: Plain sidecar editor doesn't explain why the gallery toggle is missing
status: completed
type: task
priority: low
created_at: 2026-12-28T13:50:05Z
updated_at: 2026-12-28T13:57:03Z
---

Found in the review of PR #91 (obscura-qtes).

If `galleries.yaml` has no galleries list, `npm run sidecar -- --plain` leaves out "Hide or show a gallery…" without a word. The full-screen editor shows the reason when h is pressed (`GalleryToggle.blocked`: "galleries.yaml has no galleries list to change.").

- [x] Decide how the plain editor shows the reason (a line above the question, for example)
- [x] Check the same for `allow_config_edits: false`, where the entry is missing too
- [x] Test

## Summary of Changes

"Hide or show a gallery…" always appears in the plain editor. When changes are blocked it is marked "not available", and choosing it says why. This covers `allow_config_edits` and a missing galleries list.
