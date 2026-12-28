---
# obscura-l5gh
title: 'Docs: corrections from the audit (recover --force, recovery hook, post URLs, ADRs)'
status: completed
type: task
priority: normal
created_at: 2026-12-28T19:07:35Z
updated_at: 2026-12-28T19:27:26Z
---

Found by comparing all current docs with the code on 2026-12-28.

## Todo

- [x] configuration.md, cli.md, ADR-022: recover --force replaces the configuration, whatever allow_config_edits says, without a backup
- [x] theming.md: recovery hook .gallery-index-content
- [x] content-model.md: file names of posts and pages are used as they are in the URL
- [x] sidecar-editor.md: the header says "all galleries" with several open
- [x] cli.md: the real message for an unsupported image format
- [x] configuration.md: typos in site.yaml are ignored without a warning (until obscura-06x4)
- [x] CONTRIBUTING.md: a new setting and what recover can't restore
- [x] ADR-005, ADR-015: addenda for statements that no longer hold

## Decision

File names of posts and pages are not turned into slugs like photo names: that would move published pages and break links to them. Documented instead.

## Summary of Changes

All eight corrected. The allow_config_edits exception is also in the PRD and the starter site.yaml. recover --force was tried on a scratch site: it replaced a configuration with allow_config_edits: false and left no backup. Docs only, no behaviour changed.

**Correction:** the example for an unsupported image format shows the path from the project folder again. That the message prints an absolute path is a bug in the code, fixed separately.
