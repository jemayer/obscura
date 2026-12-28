# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

Obscura is a static site generator for photography portfolio websites, written in TypeScript/Node.js. See `docs/product/PRD.md` for the full spec.

## Commands

- `npm run typecheck` — type-check without emitting
- `npm run compile` — compile TypeScript to dist-build/
- `npm run lint` — ESLint (strict, no `any`)
- `npm run format` — Prettier (auto-fix)
- `npm run format:check` — Prettier (check only)
- `npm run build` — incremental site build to dist/ (cached images are preserved)
- `npm run build:clean` — full clean build (wipes dist/ and .cache/)
- `npm run dev` — watch mode with incremental rebuild
- `npm run dev:clean` — watch mode with clean initial build
- `npm run sidecar` — full-screen sidecar YAML editor (titles, locations, captions, tags); `-- --build` builds before and after, `-- --plain` for the step-by-step fallback
- `npm run init` — scaffold site/ from examples/default-site/
- `npm run migrate` — move config/ and content/ into site/ (for upgrading from old layout)
- `npm test` — run Vitest test suite

## Architecture

The build pipeline flows in stages:

1. **Config loading** (`src/config.ts`) — parse `site/config/site.yaml` and `site/config/galleries.yaml`
2. **Content pipeline** — EXIF reading → sidecar generation → metadata merging → slug indexing → gallery/post/page loading → shortcode resolution → cross-reference graph
3. **Image processing** — resize at breakpoints, WebP conversion, thumbnail generation (via sharp)
4. **Rendering** — Nunjucks templates produce HTML pages, RSS feed, sitemap
5. **Output** — everything writes to `dist/`

Core types live in `src/types.ts` — these are the contract between pipeline stages.

The pipeline never prints: `build()` reports progress as events (`src/build-events.ts`), shown by a plain reporter (`src/reporters/plain.ts`, CI/pipes/dev) or a live Ink view. Terminal UI (live build progress, the full-screen sidecar editor) lives in `src/tui/` as `.tsx` (Ink, ADR-021); everything it uses that isn't drawing (session/undo, suggestions, terminal detection, image encoding in `src/terminal/`) is plain `.ts`. Every Ink screen has a non-Ink fallback.

## Key Conventions

- **TypeScript strict mode** — no `any`, ever. Both tsconfig and ESLint enforce this.
- **ESM** — the project uses ES modules (`"type": "module"` in package.json). Use `.js` extensions in imports.
- **Readonly types** — all interfaces use `readonly` properties. Data flows forward, never mutated in place.
- **Conventional Commits** — format: `<type>(<scope>): <description>` (see `CONTRIBUTING.md`)
- **Short-lived branches** — never commit to `main`. Branch first (`git switch -c <type>/<topic>`, e.g. `fix/webp-exif`), one topic per branch. `main` changes only through squash-merged pull requests with green CI, so the PR title must be a Conventional Commit (see `CONTRIBUTING.md`).
- **Beans tickets (optional)** — open work is tracked as Markdown files in `.beans/` ([beans](https://github.com/hmans/beans)); `beans list --ready` lists what is ready to start. If a change has a ticket, append its ID to the commit message (`[obscura-xxxx]`) and commit the ticket update with the code.
- **ADRs** — architectural decisions are in `docs/adr/`. Write an ADR before implementing a significant technical choice.
- **Test coverage mandatory** — a feature is not done until its tests pass (Vitest).
- **Config is protected** — code that creates, changes or deletes anything below `site/config/` must go through `src/config-edit.ts`, which checks `allow_config_edits` in `site.yaml` (ADR-022). Only `init`, `migrate` and `recover` are exempt.

## Directory Layout

- `src/` — TypeScript source (compiles to `dist-build/`)
- `site/` — **user-owned content** (created by `npm run init`, not in upstream repo)
  - `site/config/` — site.yaml, galleries.yaml
  - `site/content/photos/<gallery>/` — photos + sidecar YAML files
  - `site/content/posts/` — Markdown blog posts
  - `site/content/pages/` — simple Markdown pages
  - `site/themes/` — user/custom themes (override built-in themes)
- `themes/` — built-in themes, each one self-contained (manifest, templates, assets, README.md, and its own tests in `tests/`; see ADR-020)
- `test/` — core tests and the shared theme contract
- `examples/default-site/` — example content used by `npm run init`
- `dist/` — generated site output (gitignored)
- `.cache/` — build cache (image processing manifest, gitignored)
- `docs/` — PRD, ADRs, user documentation
- `.beans/` — open project tickets

## Error Policy

- Missing/ambiguous photo shortcodes, unsupported image formats → **hard error** (build fails)
- Missing/corrupt EXIF data → **warn and continue**
