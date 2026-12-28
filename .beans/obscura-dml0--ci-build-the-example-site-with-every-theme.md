---
# obscura-dml0
title: 'CI: build the example site with every theme'
status: completed
type: task
priority: normal
created_at: 2026-12-28T18:51:11Z
updated_at: 2026-12-28T18:52:13Z
---

The verify skill asks for a real build of the example site, but nothing enforces it; the tests only build small fixture sites.

- [x] Run the skill's build-example.sh in one matrix entry of ci.yml (job names unchanged, so the ruleset stays valid)
- [x] Docs: CONTRIBUTING.md, CLAUDE.md, verify skill

## Summary of Changes

- `ci.yml`: the run on Node 26 (UTC) also builds the example site with every built-in theme, using the verify skill's `build-example.sh`. Job names are unchanged. The first Linux run is the one in this ticket's pull request.
- `CONTRIBUTING.md`, `CLAUDE.md` and the script's header say so.
