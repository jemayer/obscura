---
# obscura-u8mz
title: Text from sidecars can break out of the JSON-LD script block
status: todo
type: bug
priority: high
created_at: 2026-12-21T19:47:58Z
updated_at: 2026-12-21T19:47:58Z
---

Photo pages of all three built-in themes write structured data with `{{ photo.metadata.caption | dump | safe }}` (also title and licence) inside `<script type="application/ld+json">`. JSON encoding doesn't escape `<`, so a caption containing `</script>` closes the script element and whatever follows is parsed as HTML. Found by the Newspaper review (obscura-uor3): `"description": "Cap <script>x</script>"` came out raw.

Content is written by the site's author, so the risk is low, but sidecars may be filled from imported data, and HTML injection on a published site is a security bug. It should be stopped at build time, once, in the core, not in each theme.

Approach: a core filter for JSON inside script elements (e.g. `jsonscript`) that escapes `<`, `>`, `&`, U+2028 and U+2029 as `\\u003c` etc.; replace `dump | safe` in every built-in theme; document it in the theming guide for custom themes. Check for other `| safe` uses on author text while at it.

## Todo

- [ ] Test: a caption with `</script><img src=x onerror=alert(1)>` comes out escaped and the JSON-LD still parses to the same text
- [ ] Core filter, used by all built-in themes
- [ ] Audit other `| safe` on author-controlled text
- [ ] Theming guide: how custom themes should write JSON into a script
- [ ] Changelog
