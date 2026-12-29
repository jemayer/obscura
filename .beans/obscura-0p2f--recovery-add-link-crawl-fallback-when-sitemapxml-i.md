---
# obscura-0p2f
title: 'Recovery: add link-crawl fallback when sitemap.xml is missing'
status: scrapped
type: feature
priority: deferred
created_at: 2026-05-20T12:47:32Z
updated_at: 2026-12-29T12:27:43Z
---

Follow-up to the initial site recovery feature (npm run recover).

The MVP assumes /sitemap.xml is present (always true for Obscura sites). For unusual cases — sitemap not yet rebuilt, partial mirror, or non-Obscura site that we still want to handle on a best-effort basis — add a recursive same-origin crawl that starts at the landing URL, follows internal links, and produces the same URL enumeration the sitemap parser does.

Should plug into the existing recover/sitemap.ts stage as an alternative URL source behind a flag (or auto-fallback) so the rest of the pipeline is unchanged.

## Acceptance
- [ ] CLI flag (e.g. --crawl) or automatic fallback when sitemap fetch 404s
- [ ] Same-origin only, depth-limited, respects robots.txt
- [ ] Produces the same categorised URL set (galleries / photos / posts / pages)
- [ ] Tested against a fixture site with sitemap removed
