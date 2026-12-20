---
# obscura-26z9
title: 'Kiezkicker: centre the typed hero caption on phones'
status: completed
type: feature
created_at: 2026-12-20T00:06:09Z
updated_at: 2026-12-20T00:06:09Z
---

On phones (below 48em) the homepage hero runs full width and its cut-out headline becomes one typewritten line (title · location, date). That line was left-aligned; under a full-width photo it now sits centred.

## Summary of Changes

- Phone section: `.kk-cover__headline` gets `text-align: center`.
- Test "sets the cover hero edge to edge with a typed caption on phones" checks it; docs updated.
