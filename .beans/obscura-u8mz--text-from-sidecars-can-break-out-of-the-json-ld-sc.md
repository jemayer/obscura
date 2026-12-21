---
# obscura-u8mz
title: Text from sidecars can break out of the JSON-LD script block
status: completed
type: bug
priority: high
created_at: 2026-12-21T19:47:58Z
updated_at: 2026-12-21T21:23:44Z
---

Photo pages of all three built-in themes write structured data with `{{ photo.metadata.caption | dump | safe }}` (also title and licence) inside `<script type="application/ld+json">`. JSON encoding doesn't escape `<`, so a caption containing `</script>` closes the script element and whatever follows is parsed as HTML. Found by the Newspaper review (obscura-uor3): `"description": "Cap <script>x</script>"` came out raw.

Content is written by the site's author, so the risk is low, but sidecars may be filled from imported data, and HTML injection on a published site is a security bug. It should be stopped at build time, once, in the core, not in each theme.

Approach: a core filter for JSON inside script elements (e.g. `jsonscript`) that escapes `<`, `>`, `&`, U+2028 and U+2029 as `\\u003c` etc.; replace `dump | safe` in every built-in theme; document it in the theming guide for custom themes. Check for other `| safe` uses on author text while at it.

## Todo

- [x] Test: a caption with `</script><img src=x onerror=alert(1)>` comes out escaped and the JSON-LD still parses to the same text
- [x] Core filter, used by all built-in themes
- [x] Audit other `| safe` on author-controlled text
- [x] Theming guide: how custom themes should write JSON into a script
- [x] Changelog

## Summary of Changes

- New core filter `jsonscript` in `src/rendering.ts`: JSON.stringify, then `<`, `>`, `&`, U+2028 and U+2029 as `\\uXXXX`. Same JSON value, cannot close the script.
- All three themes write title, caption and licence label in the photo page JSON-LD with it instead of `dump | safe`.
- Theme contract: the second fixture build gives the photo a hostile title and caption; every theme must keep them inside the script, render no injected element, and the JSON-LD must parse back to the exact text.
- Audit: the other unescaped outputs are rendered Markdown (`safe_html`, author HTML on purpose) and Kiezkicker's `card_rows` (captured with autoescape on). No change needed.
- `docs/theming.md`: filter table, "Text inside a script" rule, contract list. Changelog.
