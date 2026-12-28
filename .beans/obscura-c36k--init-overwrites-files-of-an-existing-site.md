---
# obscura-c36k
title: init overwrites files of an existing site/
status: todo
type: bug
priority: normal
created_at: 2026-12-28T21:28:24Z
updated_at: 2026-12-28T21:28:24Z
---

`npm run init` only stops when `site/config/site.yaml` exists. Without that file it copies the example site over what is there: a `galleries.yaml` of your own, or texts such as `about.md`, are overwritten. The docs (configuration.md, cli.md, ADR-022) promise otherwise.

**Decision:** the same rule as `recover` (`targetIsEmpty` in `src/recover/args.ts`): stop if `site/` contains anything.

Found in the documentation check, 2026-12-28.

## Todo
- [ ] Share the check with `recover`
- [ ] Message says what to do
- [ ] Tests and docs (cli.md, getting-started.md)
