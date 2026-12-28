---
# obscura-sbb5
title: Warn about post and page file names that make awkward URLs
status: completed
type: feature
priority: normal
created_at: 2026-12-28T19:16:57Z
updated_at: 2026-12-28T19:18:31Z
---

File names of posts and pages go into the URL as they are (decision in obscura-l5gh: no automatic slugs, that would move published pages). The build and validate warn instead.

## Todo

- [x] One warning listing the files, each with a better name
- [x] Leave non-Latin names (東京.md) and underscores alone
- [x] Build, dev and validate
- [x] Tests and docs

## Summary of Changes

One warning (src/content-file-names.ts) lists posts and pages whose file name slugify() would change, each with a better name; non-Latin scripts and underscores are left alone. Shown by build, dev and validate. Tried on a scratch site: names with # and ? gave 404 in the preview, and so did v1.0 (the dev server takes .0 for a file extension).
