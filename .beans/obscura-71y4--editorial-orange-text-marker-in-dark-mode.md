---
# obscura-71y4
title: 'Editorial: orange text marker in dark mode'
status: completed
type: feature
priority: normal
created_at: 2027-01-01T14:13:03Z
updated_at: 2027-01-01T14:14:41Z
---

The brown text marker in dark mode looks muddy: a see-through accent on near-black. The maintainer chose B3 from mocks (2027-01-01): filled orange #ec9a3f with dark text. Light mode stays as it is.

- [x] New colours in both dark mode blocks
- [x] Links and code inside a marker stay readable on it
- [x] Test, README

## Summary of Changes

Dark mode's marker is filled with #ec9a3f and has dark text, links and a see-through code background on it. New properties --color-marker-link and --color-marker-code-bg; in light mode they keep the old values, and screenshots before and after are identical.
