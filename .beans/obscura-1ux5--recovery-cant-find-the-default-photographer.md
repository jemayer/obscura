---
# obscura-1ux5
title: Recovery can't find the default photographer
status: todo
type: bug
priority: low
created_at: 2026-12-18T23:14:02Z
updated_at: 2026-12-18T23:14:02Z
---

`npm run recover` never recovers `default_photographer`.

`src/recover/parse-site.ts:182` reads it from `footer .site-credit` ("Photography by …"), but no built-in theme renders that element, so the field is always lost. Either the themes show the credit (when `default_photographer` is set), or recovery reads it from somewhere the themes already emit (e.g. a meta tag such as `<meta name="author">`).

Found during the Kiezkicker theme work (obscura-fbhy). The theme-contract suite dropped its `footer .site-credit` assertion because of this.

- [ ] Decide where the default photographer lives in the HTML (visible credit or meta tag)
- [ ] Emit it in editorial and kiezkicker; add the assertion back to `test/theme-contract.test.ts`
- [ ] Round-trip test: `default_photographer` survives recovery for every built-in theme
- [ ] Update the recovery hooks table in `docs/theming.md`
