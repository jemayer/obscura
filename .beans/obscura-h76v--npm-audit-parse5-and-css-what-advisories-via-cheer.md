---
# obscura-h76v
title: 'npm audit: parse5 and css-what advisories via cheerio'
status: completed
type: task
priority: high
created_at: 2026-12-21T21:32:49Z
updated_at: 2026-12-21T21:34:43Z
---

npm audit reports 7 findings (4 high, 3 moderate), all through cheerio 1.2.0, a runtime dependency used only by `npm run recover`:

- parse5 >=7.0.0 <8.1.1: denial of service through incorrect low-surrogate pairing (GHSA-wp8c-jm64-5g84)
- css-what >=2.0.0 <8.1.0: CSS injection via raw delimiters, and two stack overflows on deeply nested selectors (GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff)

The latest cheerio (1.2.0, 2026-01) doesn't take the fixed majors yet. `npm audit fix --force` would downgrade to cheerio 0.22 (2016): not an option.

## Todo

- [x] Try npm `overrides` for parse5 ^8.1.1 and css-what ^8.1.0
- [x] npm audit clean
- [x] Recovery tests and the full suite pass
- [x] Changelog

## Summary of Changes

- `package.json` `overrides`: `parse5` ^8.1.1, `css-what` ^8.1.0. Only these two: the newer helper packages (parse5-htmlparser2-tree-adapter 8, css-select 7) move to domhandler 6, while cheerio 1.2.0 is built on domhandler 5.
- `npm audit`: 0 vulnerabilities. Full suite (651) incl. the recovery round trip passes; a real `npm run recover` of the maintainer's built site (scratch copy, served locally) recovered all 320 photos, 4 posts and 2 pages.
- Remove the overrides once cheerio releases with the fixed versions.
- Changelog.
