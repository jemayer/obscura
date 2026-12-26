---
# obscura-4ya0
title: Minor dependency updates before 0.4.2
status: completed
type: task
created_at: 2026-12-26T16:32:20Z
updated_at: 2026-12-26T16:32:20Z
---

In-range updates (`npm update`, package.json ranges unchanged) before the 0.4.2 release.

## Todo

- [x] npm update
- [x] typecheck, lint, format:check, tests green
- [x] Example site: init + build in all three themes

## Summary of Changes

Lockfile only. Direct: @clack/prompts 1.1.0 → 1.9.0, @types/node 25.5.0 → 25.9.13, @types/nunjucks 3.2.6 → 3.2.7, prettier 3.8.1 → 3.10.3, turndown 7.2.4 → 7.2.5, typescript-eslint 8.75.0 → 8.77.0, yaml 2.8.3 → 2.9.1; 72 indirect packages updated, 6 added, 1 removed. No reformatting, no new lint findings, 946 tests green; the example site builds without warnings in editorial, kiezkicker and newspaper. Major versions (TypeScript 7, Vitest 5, chokidar 6, @types/node 26) left out. npm audit unchanged: 5 high under cheerio (obscura-42ab, no upstream fix yet).
