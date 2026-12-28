---
# obscura-hbxg
title: 'Docs: say what to check with every change, fix what no longer holds'
status: completed
type: task
priority: normal
created_at: 2026-12-28T18:19:57Z
updated_at: 2026-12-28T18:20:51Z
---

Follow-up to the documentation reviews (obscura-4n29, obscura-6ozl).

- [x] CLAUDE.md, verify skill, CONTRIBUTING: ask with every change what must be added, corrected or removed, for users and agents
- [x] CLAUDE.md: docs/superpowers/ is a record, not today's behaviour; complete 'Where to look'
- [x] PRD error table: unreadable sidecars, sidecars without a photo
- [x] CHANGELOG 0.5.0: recovery doesn't restore the layout; hidden photos need a shortcode or hero_image
- [x] Example site.yaml: the lightbox never shows tags
- [x] configuration.md: empty display fields, unknown hero_image
- [x] getting-started.md: a missing photo in any text stops the build
- [x] theming.md: build_timestamp, obscura_version
- [x] Recovery of hidden photos explained once, in cli.md
- [x] Published 0.5.0 release notes: show the maintainer the old and new sentences

## Summary of Changes

- CLAUDE.md, verify skill and CONTRIBUTING ask with every change what must be added, corrected or removed, for users and agents.
- CLAUDE.md marks docs/superpowers/ as a record and names more places to look.
- Corrected: PRD error table, 0.5.0 changelog (recovery), example site.yaml (lightbox tags), configuration, getting-started, theming, cli. Recovery is now explained in cli.md only.
- The published 0.5.0 release notes still have the two wrong sentences; editing them needs the maintainer's yes.
