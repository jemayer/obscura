---
# obscura-42ds
title: Mark the source of a quote, so themes can style it
status: completed
type: feature
priority: normal
created_at: 2026-12-31T16:31:32Z
updated_at: 2026-12-31T16:33:18Z
---

In a Markdown quote that ends with a closing quotation mark, a dash and a name (`> „…“ — Saul Leiter`), the build marks quote, dash and source with classes. Text and look stay the same in every theme that doesn't use them. Needed by Boutique (obscura-rds3), which prints the source on a label.

- [x] Classes `quote-text`, `quote-dash`, `quote-source` in `src/markdown.ts`
- [x] Recovery gives the same Markdown back
- [x] Docs: content-model.md, theming.md

## Summary of Changes

New `src/quotes.ts`, used by `src/markdown.ts`. The source counts only after a closing quotation mark, on the same line, a new line or in a paragraph of its own; at most 140 characters. The four existing themes have no styles for the classes and look as before.
