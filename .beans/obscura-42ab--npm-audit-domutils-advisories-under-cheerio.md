---
# obscura-42ab
title: 'npm audit: domutils advisories under cheerio'
status: todo
type: bug
priority: deferred
created_at: 2026-12-23T09:18:50Z
updated_at: 2026-12-29T20:42:13Z
---

## Problem

`npm audit` reports 5 high-severity findings (as of 2026-12-23): domutils <=4.0.2 (GHSA-42h4-gpjh-8xhf, GHSA-qx47-vpjg-465w, GHSA-f3vc-4w2g-4762, GHSA-5pwf-qwq7-cwxj, GHSA-pvqx-4ghw-x6gp, GHSA-67qx-9g9r-35qr), pulled in by cheerio@1.2.0 (cheerio-select, css-select, htmlparser2). Pre-existing on main; noticed while adding Ink on feat/sidecar-tui. `npm audit fix --force` would downgrade cheerio to 0.22 — don't.

## Fix

As in obscura-h76v: try an `overrides` entry for domutils ^4.1 (latest 4.1.2) under cheerio; check css-select/htmlparser2 compatibility; run the recover tests.

## Tasks

- [ ] Override domutils (and dependents if needed) to fixed versions
- [ ] Recover test suite green
- [ ] npm audit clean
- [ ] CHANGELOG Security entry

## Findings (2026-12-23)

No fix possible with overrides today; tried on a scratch branch off main, reverted:

- Overriding domutils ^4.1.2 (with domhandler 6, htmlparser2 12, dom-serializer 3) clears npm audit, but 165 tests fail: css-select 5.2.2 (via cheerio-select 2.1.0) calls adapter.isTag, which domutils 4 removed.
- Adding css-select ^7.0.0 fails too: cheerio-select 2.1.0 imports _compileToken, which css-select 7 no longer exports.
- Upstream is mid-migration: cheerio main uses domutils 4 for its own deps but still nests domutils 3.2.2 under cheerio-select/css-select; cheerio-select main already depends on css-select ^7 and domutils ^4.1.2 (unreleased, last commit 2026-12-22).

Fix once released: a new cheerio-select (css-select 7, domutils 4), then cheerio. Until then the risk is limited to npm run recover parsing outside HTML (CPU use on deeply nested documents); release notes should say so.

Check: `npm view cheerio-select version` (> 2.1.0) and `npm view cheerio version` (> 1.2.0).

## Checked again (2026-12-28, for 0.6.0)

Unchanged: the latest cheerio is still 1.2.0 and cheerio-select 2.1.0, and every domutils up to 4.0.2 is affected, so there is no fixed 3.x. Goes into the 0.6.0 notes under "Known issue".

## Decision (2026-12-29): wait for upstream

Still unreleased: cheerio 1.2.0 and cheerio-select 2.1.0 are the latest, the updates are on both main branches. Release requests: https://github.com/cheeriojs/cheerio/issues/5852 and https://github.com/cheeriojs/cheerio/issues/5650.

A workaround was tried and works (audit clean, all tests pass): a local adapter package that passes on domutils 4 and adds the `isTag` that css-select 5 needs, used through an override. Not adopted: too much hassle for the small risk. Only `npm run recover` reads outside HTML, usually from the user's own site; a specially made page could slow it down or crash it. Building a site is not affected.

Next: check for a new cheerio release before each Obscura release; until then it stays under "Known issue" in the changelog.
