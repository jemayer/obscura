---
# obscura-qtes
title: 'Sidecar editor: show and toggle unlisted galleries in the gallery question'
status: completed
type: feature
priority: normal
created_at: 2026-12-28T08:20:56Z
updated_at: 2026-12-28T10:18:18Z
---

The sidecar editor's gallery question ("Which galleries?") shows unlisted galleries and toggles them, writing `listed` in `galleries.yaml`. Follows the photo toggle from obscura-ss7b.

## Design (agreed 2026-12-28)

**Layout: marker column between name and count.** Names start where they do today; `⊘` gets a fixed slot of its own; unlisted galleries are dimmed. Per-gallery hidden-photo count at the end of the status column.

```
  ▸ Street           48 photos   ████████░░  12 incomplete
    Post Assets   ⊘   7 photos   ██████████  complete
    Landscapes        6 photos   ██████████  complete · 2 hidden
  ─────────────────────────────────────────────────────────────
    All galleries    61 photos   ████████░░  12 incomplete

  ↑↓ choose · Enter start · h hide/show · q quit
```

**Toggle:** `h` toggles the gallery under the cursor at once: `listed: false` to unlist, key deleted to list again. Edited with `parseDocument` so comments and order in `galleries.yaml` survive. A status line says what changed. No confirmation; h again undoes.

**Backup:** before the first write to `galleries.yaml` in an editor session, copy it to `site/config/.backups/galleries-YYYYMMDD-HHMMSS.yaml`. Keep the newest 7; delete only older files matching that name pattern. The first status line mentions the backup folder. Docs suggest adding `.backups/` to `.gitignore` for sites kept in git.

**Setting in site.yaml: `allow_config_edits`** (decided 2026-12-28), default true. It is the single switch that protects the configuration, and it covers **everything below `site/config/`**: `site.yaml`, `galleries.yaml` and any file or folder added there in future (the backups in `site/config/.backups/` included). Every Obscura tool that would create, change or delete anything there (today only the editor, later any new tool) must check it and must not write when it is off; an unreadable value counts as off. Exceptions, because they only create a configuration where none exists yet: `npm run init`, `npm run migrate`, `npm run recover`. Needs a clear explaining comment in the example site.yaml, a section in docs/content-model.md, and an ADR for the rule that binds future tools. When off, in the editor: markers and counts still show, but no `h` in the key bar, `h` says why in the status line, and the plain editor offers no gallery toggle.

**Edge cases**
- Folder without an entry in galleries.yaml: no toggle, status line says why; the editor never adds entries.
- Unreadable `listed` value (`listed: 0`): shown as listed with a note; h replaces it.
- "All galleries" row: no toggle.
- Plain editor (`--plain`): "Hide gallery" / "Show gallery" choice.
- Wording: photos are "hidden", galleries "unlisted"; both are `listed: false`.

## Open
- [x] Name of the site.yaml setting: `allow_config_edits`
- [x] Unreadable value (`no`, `"false"`, `0`, empty): warn and treat as **off** (decided 2026-12-28). Deliberately unlike `listed`: for a protection switch, a typo must never allow writes.
- [x] Spec and plan

## Todo
- [x] Picker: marker column, dimming, hidden counts
- [x] h toggle writing galleries.yaml (comment-preserving)
- [x] Backup: once per session, newest 7 kept
- [x] site.yaml setting `allow_config_edits`, with validation warning
- [x] ADR: `allow_config_edits` binds every tool that writes to site/config/
- [x] Plain editor
- [x] Docs: sidecar-editor.md, content-model.md, example site.yaml, README screenshot if the picker shows
- [x] Tests

## Summary of Changes

- The sidecar editor's gallery question shows unlisted galleries (dimmed, ⊘ marker column, `· N hidden` counts) and hides or shows them with **h**; the step-by-step editor has the same action.
- `galleries.yaml` is changed at text level (only the `listed` line), checked by re-parsing before it is written, and backed up once per session to `site/config/.backups/` (7 copies).
- New `allow_config_edits` in `site.yaml` (default true) guards every change below `site/config/` through `src/config-edit.ts` (ADR-022); `init`, `migrate` and `recover` are exempt; an unknown value counts as false and warns.
- Start-up warnings show below the editor in the build's style; the edit screen's status line has two rows; shorter warning texts in build, validate and editor.
- Deferred: pruning failure blocks the write; raw writers exported without the guard; plain outro says "Nothing changed." when only a gallery changed; plain editor doesn't explain the no-list case.
