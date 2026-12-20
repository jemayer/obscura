---
# obscura-97wx
title: Release 0.3.1
status: completed
type: task
created_at: 2026-12-20T00:11:19Z
updated_at: 2026-12-20T00:11:19Z
---

Cut Obscura 0.3.1: the first theme beyond Editorial (Kiezkicker, with its phone layout).

- [x] Changelog checked against `git log v0.3.0..main`; Unreleased becomes 0.3.1 — 2026-12-20 with an upgrade note
- [x] `npm audit`: 4 moderate findings, all css-what < 8.1 via cheerio 1.2.0 (latest) → cheerio-select 2.1.0. No upstream fix; not exploitable here (Obscura only passes fixed selectors; untrusted HTML goes through parse5/htmlparser2)
- [x] Editorial output compared v0.3.0 vs main: identical except the build timestamp
- [x] Version bump to 0.3.1

## Summary of Changes

package.json / package-lock.json at 0.3.1; CHANGELOG section for 0.3.1 with an intro, an upgrade note, the phone layout and the contributor docs.
