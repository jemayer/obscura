---
# obscura-1p64
title: 'Kiezkicker: issue number goes when the issue wraps under the title'
status: completed
type: feature
created_at: 2026-12-19T23:50:05Z
updated_at: 2026-12-19T23:50:05Z
---

Below 40em the issue ("12/26 · Ausgabe Dezember 2026") wraps onto its own line under the masthead title. There the big "12/26" repeats what "Ausgabe Dezember 2026" says, so it is hidden; from 40em it is back.

## Summary of Changes

- In the existing `@media (max-width: 39.999em)` block that wraps `.kk-issue`: `.kk-issue__number { display: none }`.
- Test "drops the issue number when the issue wraps under the title"; docs updated.
