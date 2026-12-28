---
# obscura-ss7b
title: 'Sidecar editor: show and toggle listed: false (hidden photos)'
status: completed
type: feature
priority: normal
created_at: 2026-12-28T02:26:19Z
updated_at: 2026-12-28T02:51:19Z
---

Since obscura-cgf1, `listed: false` in a sidecar hides a photo from every list (its page is still built). The sidecar editor can't show or change it yet. Maintainer's choices (2026-12-28): option C with a short marker, and a wider list when there's room.

## Design
- **Listed field:** a sixth field under License, `Listed    ◂ yes ▸`. Space or ←/→ toggles; Tab reaches it; undo and PgUp/PgDn work like other fields.
- **`h` in the photo list** hides or shows the current photo without entering the fields (fast batches: ↓ h ↓ h).
- **List marker:** a hidden photo's title is dimmed with a short marker `⊘` (two columns, like `●`; both fit: `⊘●`). Explained in the key bar hint and in the docs' list of marks.
- **Filter:** **f** gets a stop **hidden photos**; `--filter hidden` starts with it.
- **Wider list when there's room:** 30 columns at 80 (unchanged), growing with the window to about a third of its width, at most 44.
- **Writing:** hiding writes `listed: false`; showing removes the key (like *site default* for the license). An unreadable value (`listed: "false"`, empty) is shown as listed with a note; the next toggle writes a correct value.
- **Unchanged:** **p** (copy previous) copies only location and tags; *incomplete* still counts title, location, caption, tags (a hidden photo's page is public).
- **Step-by-step editor:** a "Hide photo" / "Show photo" menu entry, and the hidden filter.

## Todo
- [x] Session and writing: `listed` in the editable values and edits; hide writes `listed: false`, show removes the key; undo
- [x] Listed field in the full-screen editor (Space, ←/→)
- [x] `h` in the photo list
- [x] List marker `⊘` and dimmed title; key bar hint
- [x] List width: 30 at 80 columns, about a third of the width beyond, at most 44; preview and fields keep working at 80×24
- [x] Filter "hidden photos" (f and `--filter hidden`)
- [x] Unreadable values shown as listed with a note
- [x] Step-by-step editor: menu entry and filter
- [x] Tests for each (session, Ink components, plain editor session)
- [x] Docs: docs/sidecar-editor.md (screen sketch, marks, fields, filters, key reference), content-model.md ("The sidecar editor doesn't edit it yet" goes)

## Summary of Changes

- Session and writer: `listed` is a sixth editable value (`FieldValues.listed`, `SidecarEdits.listed`); hiding writes `listed: false`, showing removes the key. A value the build can't read is kept as text (`listedUnreadable`) and replaced by the next change.
- Full-screen editor: Listed field under License (Space, ←/→); `h` in the photo list; dimmed name with `⊘`; list a third of the window, 30–44 columns; key bar hint.
- Filter `hidden photos` (last stop on f, `--filter hidden`), in both editors.
- Step-by-step editor: Hide photo / Show photo, saved at once.
- Docs: sidecar-editor.md (Hidden photos section, screen, marks, filters, keys), content-model.md, cli.md.
- Tests: 1086 pass. New README screenshot (docs/assets/sidecar.webp) with the Listed row and the h key.
