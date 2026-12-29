---
# obscura-hvae
title: Configurable site and output folders (content in its own repo)
status: todo
type: feature
priority: low
created_at: 2026-12-25T14:06:11Z
updated_at: 2026-12-29T12:18:59Z
---

## Why

Keep the site's content (photos, sidecars, posts, pages, config, custom themes) in its own git repo, apart from the Obscura checkout. Today `site/` has to sit inside the Obscura folder as an untracked directory, so content and tool share one working tree: upgrading Obscura happens next to the content, and the content can't simply be versioned on its own.

## What

Make the source folder (today `site/`) and the output folder (today `dist/`) configurable.

- Environment variables `OBSCURA_SITE` and `OBSCURA_OUT`, read by every command (build, build:clean, dev, dev:clean, sidecar, validate).
- Flags `--site <dir>` and `--out <dir>` for one-off runs (`npm run build -- --site ../my-photos`); a flag wins over the variable.
- Relative paths resolve against the current directory.
- No setting: everything works as now (`site/`, `dist/` in the project folder).
- Not in `site.yaml`: that file lives inside the site folder, which has to be found first.

## Decisions to settle

- `build:clean` safety: once the output folder is configurable, a typo (`--out ~`) must not wipe a real folder. Refuse to clean a folder that isn't a previous Obscura output (marker file written by the build), and refuse the site folder, the project folder and any of their ancestors.
- `.cache/`: keep it out of the content repo. Proposal: it stays in the Obscura project folder; the manifest records the site path and starts fresh when that changes.
- `init`, `migrate` and `recover` write `site/`: decide whether they honour `--site` too (likely yes for `init`).

## Todo

- [ ] One place that resolves site, output and cache paths (flag > env > default); replace the hard-coded `'site'`/`'dist'` in build, config, dev, validate, sidecar-cli, init, migrate, recover
- [ ] dev watches the configured site folder
- [ ] Clean-build guard with marker file, plus tests
- [ ] Cache location as decided, plus tests
- [ ] Tests for flag/env/default resolution and relative paths
- [ ] ADR-014 addendum
- [ ] Docs: getting started (content in its own repo), CLI reference, upgrading, CLAUDE.md directory layout
