---
# obscura-49bp
title: 'Remove recover --force: recovery never overwrites an existing site'
status: completed
type: task
priority: normal
created_at: 2026-12-28T20:22:25Z
updated_at: 2026-12-28T20:24:07Z
---

`npm run recover -- <url> --force` only skips the check that site/ is empty and writes over what is there: sidecars lose data (GPS), site.yaml loses settings, there is no backup, and old files stay in between. No ADR gives a reason for it. Moving site/ away or recovering into another folder covers every use.

## Todo

- [x] Remove the flag; passing it gives a clear error
- [x] The message for a non-empty site/ names the safe ways
- [x] Tests
- [x] Documentation updated in **all** places: docs/cli.md (heading, option, and every link to its anchor), docs/configuration.md, docs/content-model.md, docs/product/PRD.md, ADR-022 (and ADR index), CONTRIBUTING.md, README, starter site.yaml, theme READMEs, CLAUDE.md, skills, code comments; repo-wide search for the old behaviour and wording

## Summary of Changes

--force is gone and refused with a clear error; unknown options are refused too (they would have become the target folder's name). Argument handling moved to src/recover/args.ts, with tests. Tried against a locally served scratch site: refusals leave site/ unchanged, recovery into another folder works.

Docs updated: cli.md, configuration.md, content-model.md, PRD, ADR-022 (addendum replaced, with the reason), CONTRIBUTING, README, starter site.yaml. Nothing to change: ADR index, theming.md, sidecar-editor.md, releasing.md, theme READMEs, CLAUDE.md, skills.

For the changelog: breaking for anyone who used recover --force.
