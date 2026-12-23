---
# obscura-42ab
title: 'npm audit: domutils advisories under cheerio'
status: todo
type: bug
priority: high
created_at: 2026-12-23T09:18:50Z
updated_at: 2026-12-23T09:18:50Z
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
