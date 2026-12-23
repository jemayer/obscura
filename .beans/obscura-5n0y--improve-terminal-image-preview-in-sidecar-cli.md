---
# obscura-5n0y
title: Improve terminal image preview in sidecar CLI
status: completed
type: task
priority: normal
created_at: 2026-03-20T18:22:49Z
updated_at: 2026-12-23T11:08:06Z
parent: obscura-lt6v
---

## Background

We replaced `terminal-image` (which pulled in the vulnerable render-gif → jimp@0.14 → file-type/phin chain) with a ~30-line ANSI half-block renderer using sharp. It works but is basic — no aspect-ratio-aware sizing, no iTerm2/Kitty/WezTerm native inline image support, no color quantization for terminals without 24-bit color.

The renderer lives in `src/sidecar-cli.ts` (`renderAnsiImage` function).

## Possible improvements

### Enhance the built-in renderer
- Aspect-ratio-aware sizing (terminal cells are ~2:1, so width should be roughly 2× height in characters)
- Detect 24-bit color support and fall back to 256-color ANSI for older terminals
- Add a dim border or padding for visual separation from CLI prompts

### Or adopt a maintained alternative
Any replacement must be:
- Actively maintained (published within the last 12 months)
- Free of known security vulnerabilities
- Reasonably prominent (>1k weekly downloads)
- No dependency on jimp@0.x or other abandoned packages

Candidates to evaluate:
- **term-img** — native inline images for iTerm2/Kitty/WezTerm (already was a transitive dep, lightweight)
- **terminal-kit** — full terminal toolkit with image rendering
- **@napi-rs/canvas** or similar — if we need pixel-level control without jimp
- Combine: `term-img` for capable terminals + built-in ANSI fallback

## Tasks

- [x] Evaluate terminal image rendering alternatives
- [x] Improve aspect ratio handling in current renderer
- [x] Add iTerm2/Kitty native inline image support (term-img or similar)
- [x] Test across terminals: Ghostty, iTerm2 and Terminal.app checked by the maintainer (VS Code, Kitty, WezTerm, Windows Terminal not tested; `--preview=` overrides the detection)
- [x] Ensure no new audit warnings introduced

## Progress (2026-12-23, obscura-lt6v)

Done as part of the sidecar TUI (`src/terminal/image.ts`, `src/terminal/capabilities.ts`, `src/tui/preview.tsx`): no new dependency for images; Kitty graphics with Unicode placeholders (Ghostty, Kitty), iTerm2 inline images (iTerm2, WezTerm), 24-bit and 256-colour half blocks, none with NO_COLOR; cell size queried from the terminal (`CSI 16 t`) so every aspect ratio fits undistorted. Ink/React add no audit findings (the 5 open ones are domutils under cheerio, obscura-42ab).

Testing across terminals: Ghostty checked in the spike; iTerm2, WezTerm, Kitty, Windows Terminal, VS Code not yet.

## Summary of Changes

Solved by the sidecar TUI (obscura-lt6v): Kitty graphics with Unicode placeholders (Ghostty, Kitty), iTerm2 inline images (iTerm2, WezTerm), 24-bit and 256-colour half blocks elsewhere, none with NO_COLOR or `--no-preview`. The terminal cell size is queried, so every aspect ratio fits undistorted. No new image dependency. Checked by the maintainer: real photo in Ghostty and iTerm2, half blocks in Apple Terminal.
