---
# obscura-z1he
title: 'Kiezkicker: burger menu unreadable (ink on dark curtain, filled marker in Flutlicht)'
status: completed
type: bug
priority: high
created_at: 2026-12-19T20:38:36Z
updated_at: 2026-12-19T20:38:36Z
---

The phone menu kept the base theme's inverted curtain: dark background, but Kiezkicker set the links to ink, so in light mode only the current page was readable. In Flutlicht a more specific dark-mode rule filled the marker circle with cream, hiding the current page's name.

## Summary of Changes

The menu is now a sheet of zine paper (--kk-paper, ink links, red hover, red marker outline, ink X) in both modes, since paper and ink swap by themselves in Flutlicht. The mode-specific inversion rules were removed. Test in test/kiezkicker.test.ts.
