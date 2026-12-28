---
# obscura-rxp0
title: 'Sidecar app tests: typing right after Tab can reach the photo list'
status: completed
type: bug
priority: normal
created_at: 2026-12-28T03:17:20Z
updated_at: 2026-12-28T03:18:57Z
---

CI on the #86 merge (Node 22) failed '↓ moves to the next photo and saves the edits of the one left': after Tab, the test typed 'Alpha' before the app had moved the focus, so the letters reached the photo list, and 'h' (since obscura-ss7b) hid the photo. The test helper waits a fixed 30 ms after each key.

## Todo
- [x] Reproduce with a shorter pause
- [x] After keys that move the focus, wait for the app's next frame before going on
- [x] Suite green, also with the short pause

## Summary of Changes

- Reproduced: with a 2 ms pause after each key, 17 of the 43 app tests failed every time.
- `press` (test/helpers/tui-keys.ts) waits, after Tab, Shift-Tab, Enter and Esc, until the app has drawn its next frame (at most 1 s), then pauses as before. The sized test terminal (test/helpers/ink-render.ts) counts the frames. ink-testing-library renders keep the fixed pause.
- With the 2 ms pause the 43 app tests pass three runs in a row; with the normal 30 ms the suite passes (1086), as fast as before. No app code changes.
