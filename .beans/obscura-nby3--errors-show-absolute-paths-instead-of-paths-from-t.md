---
# obscura-nby3
title: Errors show absolute paths instead of paths from the project folder
status: completed
type: bug
priority: normal
created_at: 2026-12-28T19:27:57Z
updated_at: 2026-12-28T19:30:58Z
---

Same problem as obscura-x1u5, in errors: unsupported image format, invalid frontmatter or date, photo not found in a text, duplicate photo slug, missing site.yaml, theme not found, theme manifest missing or invalid (also in "Caused by").

## Todo

- [x] Every error shown by build, dev, validate and sidecar has paths from the project folder
- [x] A test for each message
- [x] The rule in CONTRIBUTING, "Build Output"

## Summary of Changes

Errors are shortened where they are shown (errorText and projectPaths in src/messages.ts), so code that throws can keep using the path it has, and system errors (ENOENT) are covered too. Also fixed: "Change detected" in npm run dev. Each message was triggered with build and validate on a scratch site, dev with one of them; the sidecar editor was not tried interactively.
