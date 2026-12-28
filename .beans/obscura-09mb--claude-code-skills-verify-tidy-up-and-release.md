---
# obscura-09mb
title: 'Claude Code skills: verify, tidy-up and release'
status: completed
type: task
priority: normal
created_at: 2026-12-28T13:41:41Z
updated_at: 2026-12-28T13:42:18Z
---

Three routines were repeated by hand or from memory in every session. Record them as project skills in .claude/skills/.

- [x] verify: four checks, plus a real build of the example site in a scratch folder where the change can affect it
- [x] tidy-up: clean up after a squash merge, without losing unmerged commits
- [x] release: follow docs/releasing.md, with a stop before every public step (user-invoked only)

## Summary of Changes

- .claude/skills/verify: the changed files decide what is built or tried after the four checks; scripts/build-example.sh builds the working tree with all or selected themes and never touches site/.
- .claude/skills/tidy-up: checks the merge on GitHub and looks for unmerged commits before deleting the branch.
- .claude/skills/release: finds out where a release stands and waits for approval before each public step.
