---
# obscura-pva3
title: 'Sidecar editor: polish from the final review'
status: todo
type: task
priority: low
created_at: 2026-12-23T11:59:23Z
updated_at: 2026-12-23T11:59:23Z
---

Minor issues found in the final review of the full-screen sidecar editor (obscura-lt6v), deferred because none affects normal use. Fixed since the review: cut-off "q quit", license field, step-by-step editor crash on a broken sidecar, suggestion pools rebuilt on every key press.

## Todo

- [ ] Strip control characters (C0/C1, ESC) from EXIF and sidecar text before drawing it (buildContextLine, photo list, fields, step-by-step log lines)
- [ ] iTerm2 preview: don't re-send the PNG after every render (src/tui/preview.tsx); only when photo or size changes
- [ ] Preview: decode each photo once (metadata + resize), cache per path, debounce fast scrolling and resizing
- [ ] Layout: FIELDS_RESERVE (15 rows) can overflow with many wrapped tags plus open suggestions and the similar-tag hint
- [ ] Tag input: lowercase while typing, not only when the tag is added
- [ ] `--plain --build` (and TERM=dumb): use the plain build reporter, not the live Ink view
- [ ] Loading photos fails: show the error and let q quit instead of hanging on "Loading photos…"
- [ ] Undo: keep edits typed while its write is running (merge pending like saveIndex)
- [ ] Undo history across gallery switches with g (key the session by sidecar path instead of index)
- [ ] Tests: save into an empty .yaml and into a malformed sidecar through the editor
- [ ] Cell-size query: handle (or swallow) a reply that arrives after the 150 ms timeout, so Ink doesn't read it as a key
