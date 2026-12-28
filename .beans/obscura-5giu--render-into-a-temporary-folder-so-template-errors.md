---
# obscura-5giu
title: Render into a temporary folder, so template errors keep the last site
status: todo
type: feature
priority: low
created_at: 2026-12-28T21:37:03Z
updated_at: 2026-12-28T21:37:03Z
---

Since obscura-f9m9, a failed build keeps the last good site in `dist/`, with two exceptions. One is an error inside a theme template (missing template, unclosed `{% if %}`): it only shows up while the pages are written, when the old ones are already gone. It mainly affects people who write or change a theme; `npm run build && …` already prevents deploying the result.

Idea: render all pages into a temporary folder and replace the old ones only if that succeeds.

The other exception, a photo that cannot be processed with `--clean`, is not covered by this: the images are wiped before.

## Todo
- [ ] Render into a temporary folder, then swap; clean it up after a failure
- [ ] Extend test/keep-dist.test.ts with a broken and a missing template
- [ ] Docs: the exceptions in cli.md ("On error") and deployment.md
