---
# obscura-599m
title: Release 0.3.2
status: completed
type: task
created_at: 2026-12-21T21:47:24Z
updated_at: 2026-12-21T21:47:24Z
---

Cut Obscura 0.3.2: the Newspaper theme, the site language, and the pre-release fixes.

- [x] Changelog checked against `git log v0.3.1..main`: complete (only #35, docs screenshots, has no line); Unreleased becomes 0.3.2 — 2026-12-21 with an intro, upgrade notes and topic sections
- [x] `npm audit`: 0 vulnerabilities (parse5/css-what overrides, obscura-h76v)
- [x] Full suite on a case-sensitive APFS volume: 659 passed, 1 skipped (the case-insensitive-only test)
- [x] Real upgrade on scratch clones of the maintainer's sites (git checkout main, npm ci, npm run build): Editorial from 0.3.0, Kiezkicker from 0.3.1, and Newspaper all build; 320/320 photos from the cache, 0 of 1,598 image files rewritten
- [x] Editorial output 0.3.0 vs main: 10 files differ, all expected (theme CSS for long words; 7 photo pages whose caption has `<3`, now `\u003c3` in JSON-LD)
- [x] Version bump to 0.3.2

## Summary of Changes

package.json / package-lock.json at 0.3.2; CHANGELOG section for 0.3.2.
