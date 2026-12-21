---
# obscura-kndm
title: Remove the parse5/css-what overrides once cheerio uses the fixed versions
status: todo
type: task
priority: low
created_at: 2026-12-21T21:37:07Z
updated_at: 2026-12-21T21:37:07Z
---

obscura-h76v added npm `overrides` to `package.json` (`parse5` ^8.1.1, `css-what` ^8.1.0), because cheerio 1.2.0 still depends on versions with advisories. Once cheerio ships with the fixed versions, the overrides are dead weight. Worse, if a later cheerio needs newer majors (say parse5 9), the override would force the old ones and break `npm run recover`.

Check: `npm view cheerio dependencies` (and of its helpers) wants parse5 >= 8.1.1 and css-what >= 8.1.0.

## Todo

- [ ] cheerio's latest release depends on fixed versions (check above)
- [ ] Upgrade cheerio, remove both entries from `overrides` (and the key if empty)
- [ ] `npm audit` clean, full suite incl. recovery round trip passes
- [ ] Changelog
