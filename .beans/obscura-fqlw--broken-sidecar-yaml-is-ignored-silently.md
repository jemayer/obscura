---
# obscura-fqlw
title: Broken sidecar YAML is ignored silently
status: completed
type: bug
priority: normal
created_at: 2026-12-28T15:51:00Z
updated_at: 2026-12-28T17:14:39Z
---

A sidecar with a YAML error is treated as if it were not there: `loadSidecar()` in `src/metadata.ts` catches the parse error and returns undefined. `npm run build` and `npm run validate` report nothing, and the photo loses its title, location, caption and tags on the site. Contradicts the error policy ("never fail silently", CONTRIBUTING.md). Only the sidecar editor notices, when saving.

Found in the documentation review (obscura-4n29, F1).

## Todo
- [x] Tell "no sidecar" from "unreadable sidecar" in `src/metadata.ts`
- [x] Decide: warn and carry on, or stop the build
- [x] Report file, line and reason in `build`, `dev` and `validate`
- [x] Tests: broken YAML, unreadable file, missing sidecar (stays silent)
- [x] Docs: Common Errors in `docs/cli.md`

## Summary of Changes

- Decision (2026-12-28): stop the build. A broken sidecar also loses `listed: false` and `license`, so a warning could let a hidden photo be published.
- `loadGalleries()` collects all unreadable sidecars and throws one `UnreadableSidecarsError` with path, line and reason. Covers YAML errors, files that can't be opened, and files that hold no fields (plain text, a list). Missing and empty sidecars stay silent.
- `validate` lists them under galleries. If the galleries can't be loaded for any reason, blog posts are reported as not checked instead of repeating the galleries' error.
- Docs: Common Errors in docs/cli.md, docs/content-model.md, error policy in CONTRIBUTING.md.

For the release notes ("Upgrading"): a site with a broken sidecar built until now and will fail after the update; `npm run validate` lists the files.
