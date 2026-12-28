---
# obscura-6ozl
title: 'Docs for people and agents: correct the PRD, trim CLAUDE.md, index the ADRs'
status: completed
type: task
priority: normal
created_at: 2026-12-28T11:23:25Z
updated_at: 2026-12-28T13:00:17Z
---

Review of the Claude Code setup on 2026-12-28 found documentation that has drifted or is hard to find.

- [x] PRD: bring it in line with the current code (listed, sitemap, themes, commands)
- [x] CLAUDE.md: drop what agents can read from the code; add the single-test command, the site/ warning and 'check existing ADRs first'
- [x] ADR index in docs/adr/README.md
- [x] Move project decisions from the maintainer's agent memory into the repo
- [x] CONTRIBUTING.md: beans snippet without the PreCompact hook
- [x] Correct the status of shipped specs

## Summary of Changes

- PRD corrected to match the code (unlisted galleries, routes, sitemap, three themes, warnings, commands), with a new "Design Principles" section; the README no longer calls it the full spec.
- CLAUDE.md cut from 71 to 38 lines: checks, what to look at before changing something, conventions.
- New index of all ADRs in docs/adr/README.md; CONTRIBUTING.md asks for a line there with each new ADR and allows dated addenda.
- CONTRIBUTING.md: the beans snippet has only the SessionStart hook.
- Eight specs carry their real status.
