---
# obscura-lt6v
title: Sidecar editor as a full-screen TUI, with --build
status: completed
type: feature
priority: normal
created_at: 2026-12-23T08:54:22Z
updated_at: 2026-12-23T12:24:40Z
---

Full-screen Ink-based sidecar editor (photo list, image preview, all fields at once, autosave + undo, slug-aware suggestions), a step-by-step fallback with back/forward for basic terminals, build progress events with a shared progress display, and `sidecar --build` (build → edit → incremental rebuild on quit). Design: docs/superpowers/specs/2026-12-23-sidecar-tui-design.md

## Plan

docs/superpowers/plans/2026-12-23-sidecar-tui.md

- [x] Task 1: Ink tooling and ADR-021
- [x] Task 2: Build events and the plain reporter
- [x] Task 3: Live build progress
- [x] Task 4: Sidecar session (save, clear, undo)
- [x] Task 5: Suggestions
- [x] Task 6: Terminal capabilities
- [x] Task 7: Image encoding
- [x] Task 8: Editor components
- [x] Task 9: SidecarApp
- [x] Task 10: Step-by-step fallback
- [x] Task 11: sidecar-cli and --build
- [x] Task 12: Docs, changelog, beans (manual check: see Still open)

## Still open

- [x] Manual check by the maintainer: Ghostty, iTerm2 (real photo) and Apple Terminal (half blocks)
- [x] Retake docs/assets/sidecar.png: moved to obscura-p4e6

## Summary of Changes

- `build()` reports progress as events (src/build-events.ts); a plain reporter keeps the old output for CI and pipes, a live Ink view shows stages and a progress bar in terminals.
- `npm run sidecar` is a full-screen Ink editor (ADR-021): photo list, preview (Kitty, iTerm2, half blocks), EXIF line and all fields; autosave and undo; slug-grouped suggestions for locations and tags; filters including incomplete; gallery picker with completion bars; one job per key in the fields; tag removal; license cycling.
- Step-by-step fallback (--plain, small or basic terminals) with back and forth navigation.
- `--build` builds, edits and rebuilds only if something changed; --gallery, --filter, --preview options.
- `s` sorts the photo list by file name (default), date (newest or oldest first) or title; `--sort` sets the starting order, also for --plain.
- Failed saves are retried on quit and reported with exit code 1.
- New guide docs/sidecar-editor.md.
