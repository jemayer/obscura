---
# obscura-1ux5
title: Recovery can't find the default photographer
status: completed
type: bug
priority: low
created_at: 2026-12-18T23:14:02Z
updated_at: 2026-12-29T12:47:41Z
---

`npm run recover` never recovers `default_photographer`.

`src/recover/parse-site.ts:182` reads it from `footer .site-credit` ("Photography by …"), but no built-in theme renders that element, so the field is always lost. Either the themes show the credit (when `default_photographer` is set), or recovery reads it from somewhere the themes already emit (e.g. a meta tag such as `<meta name="author">`).

Found during the Kiezkicker theme work (obscura-fbhy). The theme-contract suite dropped its `footer .site-credit` assertion because of this.

- [x] Decide where the default photographer lives in the HTML (visible credit or meta tag): `data-default-photographer` on the generator tag, see the addendum to ADR-015
- [x] Emit it in every built-in theme; add the assertion back to `test/theme-contract.test.ts`
- [x] Round-trip test: `default_photographer` survives recovery for every built-in theme
- [x] Update the recovery hooks table in `docs/theming.md`

## Summary of Changes

- The ticket was partly out of date: the name was already recovered when all photos had the same photographer, and Newspaper shows `.site-credit`.
- All themes name `default_photographer` in the generator tag; recovery reads that first, then the credit, then the name all photos share.
- Fixed on the way: when all photos named someone other than the site's default, recovery removed that name from the sidecars, so the photos were credited to the default.
