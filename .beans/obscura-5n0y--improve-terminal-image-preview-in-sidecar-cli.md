---
# obscura-5n0y
title: Improve terminal image preview in sidecar CLI
status: todo
type: task
priority: normal
created_at: 2026-03-20T18:22:49Z
updated_at: 2026-03-20T18:25:49Z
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

- [ ] Evaluate terminal image rendering alternatives
- [ ] Improve aspect ratio handling in current renderer
- [ ] Add iTerm2/Kitty native inline image support (term-img or similar)
- [ ] Test across terminals (iTerm2, Terminal.app, VS Code, Kitty, WezTerm, Windows Terminal)
- [ ] Ensure no new audit warnings introduced
