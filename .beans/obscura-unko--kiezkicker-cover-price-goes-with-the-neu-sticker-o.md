---
# obscura-unko
title: 'Kiezkicker: cover price goes with the NEU! sticker on phones'
status: completed
type: feature
created_at: 2026-12-19T23:46:19Z
updated_at: 2026-12-19T23:46:19Z
---

On phones (below 48em) the homepage hides the NEU! sticker. The cover price under the rule ("gegen Spende · DM 2,–") belongs with it and now goes too, so the line under the masthead is just the subtitle.

## Summary of Changes

- Phone section: `.kk-cover__new, .kk-subline__price { display: none }` in one rule.
- Test "sets the cover hero edge to edge with a typed caption on phones" checks both are hidden by the same rule; docs updated.
