---
# obscura-qy9c
title: 'Dev: full-screen TUI with live reload and shortcuts'
status: todo
type: feature
priority: normal
created_at: 2026-12-23T08:54:22Z
updated_at: 2026-12-23T08:54:25Z
blocked_by:
    - obscura-lt6v
---

## Goal

Bring `npm run dev` up to the sidecar TUI (built on the Ink layer and the build progress events from the sidecar work).

## Scope

- Full-screen dev view: server URL, last build (stages, timings, warnings), change log
- Live reload in the browser after each rebuild
- Keyboard shortcuts: r rebuild, c clean rebuild, o open browser, q quit
- Port selection: `--port`, and fall back to the next free port instead of crashing on EADDRINUSE
- Plain output when stdout is not a TTY

Depends on the sidecar TUI work (Ink ADR, build progress events).
