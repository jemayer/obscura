# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Obscura is a static site generator for photography portfolio websites, written in TypeScript/Node.js. [`docs/product/PRD.md`](docs/product/PRD.md) says what it is for and what it deliberately isn't; the files directly in `docs/` describe how it behaves today. `docs/superpowers/` holds old designs and plans, never updated: don't take current behaviour from there.

Where to look, and what to update: settings in `site.yaml` in [`docs/configuration.md`](docs/configuration.md); content files and `galleries.yaml` in [`docs/content-model.md`](docs/content-model.md); templates in [`docs/theming.md`](docs/theming.md); the sidecar editor in [`docs/sidecar-editor.md`](docs/sidecar-editor.md); error policy, messages and tests in [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Checks

All four must pass before a change is done; CI runs the same ones, and builds the example site with every theme.

- `npm run typecheck`
- `npm run lint`
- `npm run format:check` — `npm run format` fixes. Never run Prettier on templates, CSS, Markdown or YAML: they are hand-formatted.
- `npm test` — one file: `npx vitest run test/config-edit.test.ts`; one test: add `-t "part of its name"`

The site commands (`build`, `dev`, `sidecar`, `validate`, `recover`) are described in [`docs/cli.md`](docs/cli.md); `package.json` has the full list.

## Before You Change Something

- **`site/` is somebody's own website**, not part of this repo, even when it exists in the checkout. Don't edit or commit it, and ask before running `npm run build`, `dev` or `sidecar` here: they write into it (new sidecars, for example). Test with fixtures or a scratch copy.
- **Check [`docs/adr/`](docs/adr/README.md) for an existing decision** on what you are about to change; the index has one line per decision. A significant technical choice gets a new ADR before the code.
- **Branch first** (`git switch -c <type>/<topic>`, one topic per branch), never commit to `main`. `main` changes only through squash-merged pull requests with green CI, so the PR title must be a Conventional Commit (see [`CONTRIBUTING.md`](CONTRIBUTING.md)).

## Conventions

- **The build is one sequence in `src/build.ts`**, with numbered steps: config → validation → sidecars → galleries → posts and pages → images → rendering. Read it before changing a stage or adding one.
- **TypeScript strict, no `any`, ever.** ES modules with `.js` extensions in imports.
- **Readonly types** — data flows forward through the pipeline, never mutated in place. `src/types.ts` is the contract between the stages.
- **The pipeline never prints.** `build()` reports events (`src/build-events.ts`), and reporters show them. User-facing messages are `Message` objects (`src/messages.ts`); the four kinds and when to use them are in CONTRIBUTING.md, "Build Output".
- **Problems either stop the build or warn, never pass silently** (CONTRIBUTING.md, "Error Policy"). Existing code that still passes one silently is a bug, not a pattern to copy.
- **Content dates only through `src/dates.ts`** (ADR-017): they must not depend on the machine's timezone.
- **Sidecar values only through `src/sidecar-values.ts`** (ADR-023), for build and editor alike; units and rounding are in `src/measurements.ts`. Change a sidecar only as text, through `src/yaml-edit.ts`: never write the parsed file back.
- **Config is protected** — code that creates, changes or deletes anything below `site/config/` must go through `src/config-edit.ts`, which checks `allow_config_edits` in `site.yaml` (ADR-022). Only `init`, `migrate` and `recover` are exempt.
- **Prefer the filesystem over new settings** — the folder is the gallery. When a feature needs new input from the user, look first for a form that lives next to the photos (PRD, "Design Principles").
- **"Untitled" is a real title**, not a missing one: don't flag, filter or replace it. Image descriptions keep it too and add place and date (`src/photo-alt.ts`).
- **Every Ink screen has a non-Ink fallback** (ADR-021). Only drawing lives in `src/tui/*.tsx`; logic stays in plain `.ts`.
- **Themes are self-contained** (ADR-020) and must work from 320px up: see "Rules Every Theme Must Follow" in [`docs/theming.md`](docs/theming.md).
- **Tests and docs are part of the change.** Before committing, ask: what must be added, corrected or removed, for users (`docs/`, README, theme READMEs, comments in the example `site.yaml`) and for agents (`CLAUDE.md`, skills)? Search for the old behaviour, not only the file you expect; "nothing" is a valid answer, but say it. The docs check is as mandatory as the tests: do it before every commit as described in the `verify` skill, step 4, report the result for each place to the user, and sum it up in a `Docs:` line in the commit message (a hook refuses the commit without one).
- **Commits** — Conventional Commits: `<type>(<scope>): <description>`.
- **Beans tickets (optional)** — open work is tracked as Markdown files in `.beans/` ([beans](https://github.com/hmans/beans)); `beans list --ready` lists what is ready to start. If a change has a ticket, append its ID to the commit message (`[obscura-xxxx]`) and commit the ticket update with the code.
