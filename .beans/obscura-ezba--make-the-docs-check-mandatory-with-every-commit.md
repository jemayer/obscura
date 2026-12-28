---
# obscura-ezba
title: Make the docs check mandatory with every commit
status: completed
type: task
priority: normal
created_at: 2026-12-28T18:41:19Z
updated_at: 2026-12-28T18:42:41Z
---

The rule to check the docs with every change is in CLAUDE.md, CONTRIBUTING.md and the verify skill, but nothing enforces it: in obscura-fl96 the check was partial and not reported.

- [x] Hook: block an agent's `git commit` without a `Docs:` line in the message, and say what to check
- [x] `verify` skill, step 4: every place in turn, all file types (template and code comments too), result per place
- [x] CLAUDE.md: the `Docs:` line and the report are mandatory
- [x] CONTRIBUTING.md: mention the hook
- [x] Test the hook

## Summary of Changes

- `.claude/settings.json` registers a `PreToolUse` hook, `.claude/hooks/require-docs-line.js`: it refuses an agent's `git commit` without a `Docs:` line and says what to check. `--no-edit` is let through (the message stays). The hook can't tell whether the check was thorough. Tests: `test/docs-check-hook.test.ts`.
- `verify` skill: applies to every commit; step 4 goes through every place, all file types, and reports a table.
- `CLAUDE.md` makes the check and the report mandatory; `CONTRIBUTING.md` explains the hook, and its list of places now includes comments in code, tests and templates.
