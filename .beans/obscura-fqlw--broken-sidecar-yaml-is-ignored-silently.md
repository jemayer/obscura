---
# obscura-fqlw
title: Broken sidecar YAML is ignored silently
status: todo
type: bug
priority: normal
created_at: 2026-12-28T15:51:00Z
updated_at: 2026-12-28T15:51:00Z
---

A sidecar with a YAML error is treated as if it were not there: `loadSidecar()` in `src/metadata.ts` catches the parse error and returns undefined. `npm run build` and `npm run validate` report nothing, and the photo loses its title, location, caption and tags on the site. Contradicts the error policy ("never fail silently", CONTRIBUTING.md). Only the sidecar editor notices, when saving.

Found in the documentation review (obscura-4n29, F1).

## Todo
- [ ] Tell "no sidecar" from "unreadable sidecar" in `src/metadata.ts`
- [ ] Decide: warn and carry on, or stop the build
- [ ] Report file, line and reason in `build`, `dev` and `validate`
- [ ] Tests: broken YAML, unreadable file, missing sidecar (stays silent)
- [ ] Docs: Common Errors in `docs/cli.md`
