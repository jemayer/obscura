# ADR-021: Ink as the Terminal UI Layer

- **Date:** 2026-12-23
- **Status:** Accepted

## Context

Obscura's command-line tools print plain lines (`build`, `dev`) or walk through
one prompt after another with `@clack/prompts` (`sidecar`). The sidecar editor
in particular is a fixed sequence: 6–7 prompts per photo, no way back to an
earlier photo, and a preview that scrolls away above the prompts. The build
prints nothing while processing images, so a clean build of a few hundred
photos looks frozen for minutes.

The sidecar editor is to become a full-screen terminal app: a photo list, a
real image preview, every field on one screen, and free movement between
photos (`obscura-lt6v`, design in
`docs/superpowers/specs/2026-12-23-sidecar-tui-design.md`). That needs a layer
for layout, focus, keyboard input, text editing and terminal resizing, which
clack does not have: it only draws one prompt at a time.

Constraints: TypeScript strict ESM, Node 22, 24 and 26 in CI, a clean
`npm audit`, tests in Vitest, and a working fallback on every terminal.

## Decision

**Use [Ink](https://github.com/vadimdemedes/ink) (React for the terminal) for
full-screen and live terminal output,** with `@inkjs/ui` for inputs, selects
and spinners and `ink-testing-library` for tests. Screens are `.tsx` files in
`src/tui/`; everything they use that isn't drawing (session state, undo,
suggestions, terminal detection, image encoding) stays in plain `.ts` modules
that work without Ink.

Rules that come with it:

1. **Every Ink screen has a non-Ink path.** When stdout is not a terminal (CI,
   pipes), output is plain text, unchanged from before. The sidecar editor
   keeps a step-by-step mode (clack) for small or basic terminals and
   `--plain`.
2. **The pipeline never prints.** `build()` reports progress as events; the
   command line decides whether Ink or plain text shows them.
3. **Real images only on terminals known to support them** (Kitty graphics
   with Unicode placeholders, iTerm2 inline images); all others get coloured
   half blocks or nothing.

## Alternatives Considered

- **Our own terminal layer, no dependency.** Full control, and image placement
  is easy when we own the cursor. But text editing (cursor movement, umlauts
  and wide characters, paste, resizing) is over 1,000 lines of code that has
  nothing to do with photography and would be ours to maintain. Rejected.
- **A better clack wizard only** (back/forward, edit one field). Cheapest, but
  still one prompt at a time; it doesn't give the editor a screen of its own.
  Kept as the fallback, not as the main UI.
- **OpenTUI.** Needs Node ≥ 26.4 with `--experimental-ffi`; CI also runs Node
  22 and 24. Ruled out.
- **blessed / neo-blessed.** Unmaintained. Ruled out.

A throwaway spike (Ghostty) confirmed the deciding risk: Ink can host a real
photo preview. With Kitty graphics and Unicode placeholders the image is plain
text cells inside Ink's layout: sharp, correctly proportioned, no flicker when
switching photos, unaffected by typing elsewhere on the screen, and the
terminal is clean after exit. Placing images at absolute positions after each
render also works; it needs the terminal's real cell size, which the editor
asks for at startup.

## Consequences

- **Dependencies:** `ink` 8, `react` 19, `@inkjs/ui` 2 (runtime);
  `@types/react`, `ink-testing-library` (dev). Measured: 46 runtime packages,
  about 25 MB in `node_modules` (18 MB of it `es-toolkit`), no native add-ons
  (the layout engine is WebAssembly), no audit findings of their own. Ink 8
  needs Node ≥ 22, which matches CI.
- **Tooling:** `tsconfig.json` sets `"jsx": "react-jsx"`; Vitest, ESLint and
  Prettier include `.tsx`.
- **Tests:** screens are tested as text frames with `ink-testing-library`,
  without a real terminal. The real-image path is checked by hand in a
  supporting terminal.
- **Nothing changes in the generated site.** Ink runs only in the command-line
  tools and never reaches `dist/`.
- `dev` can move to the same layer later (`obscura-qy9c`).
