---
# obscura-x3zj
title: Config writers can be called without the allow_config_edits check
status: completed
type: task
priority: low
created_at: 2026-12-28T13:50:05Z
updated_at: 2026-12-28T13:57:03Z
---

Found in the review of PR #91 (obscura-qtes).

`src/config-edit.ts` exports `setGalleryListed` and `backupConfigFile`, which write below `site/config/` without looking at `allow_config_edits`. Only `createGalleryToggle` checks it. Nothing calls them directly outside the tests today, but a later tool could, and ADR-022 promises that this one switch protects the whole folder.

- [x] Make the guarded way the only one other modules can use
- [x] Adapt the tests that call the two functions directly
- [x] Check that ADR-022 and CLAUDE.md still describe it correctly

## Summary of Changes

`setGalleryListed` and `backupConfigFile` are private to `src/config-edit.ts`; `createGalleryToggle` is the only way in, and the tests use it too. CLAUDE.md is still correct; ADR-022 only gained the rule about old backups.
