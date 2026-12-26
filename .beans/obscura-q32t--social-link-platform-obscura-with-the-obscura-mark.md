---
# obscura-q32t
title: Social link platform 'obscura' with the Obscura mark
status: completed
type: feature
priority: normal
created_at: 2026-12-26T15:00:39Z
updated_at: 2026-12-26T15:20:54Z
---

## Why

The example site should link to the project homepage https://obscura.md in its footer, next to GitHub (added in obscura-dsza), with the Obscura mark from the homepage's footer as its icon. Social links accept only a fixed list of platforms, so this needs a new one. For users it works as an optional "made with Obscura" credit: keep the line or delete it.

## The icon

From the footer of https://obscura.md (`footer .mark`):

```html
<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5 3 21h18z" fill="currentColor" opacity=".35"/><circle cx="12" cy="5" r="2.8" fill="currentColor"/></svg>
```

## Todo

- [x] `obscura` in `VALID_SOCIAL_PLATFORMS` (src/config.ts) and the platform type (src/types.ts)
- [x] Icon in `partials/social-icons.html` of editorial, kiezkicker and newspaper (class `social-links__icon`, currentColor, works in light and dark mode)
- [x] `npm run recover`: map obscura.md links to the platform (src/recover/parse-site.ts)
- [x] Tests: test/social-links.test.ts (supported platforms), theme tests render the icon
- [x] Docs: docs/content-model.md social links section; the comment in examples/default-site/site/config/site.yaml
- [x] Example site: add `- platform: obscura` with `url: https://obscura.md` after GitHub
- [x] Consider: the partial sets `rel="me"` on every link, which claims the page as the site owner's own profile; not true for a credit link to obscura.md (or the GitHub link to the Obscura repo)

## Summary of Changes

- New social link platform `obscura` (type, config check), with the Obscura mark from the obscura.md footer as its icon in editorial, kiezkicker and newspaper.
- Links of platform `obscura` get `rel="noopener"`; all other platforms keep `rel="me noopener"` (maintainer decision: the obscura link is a credit, not the owner's profile).
- `npm run recover` maps obscura.md links (also www. and subpages) to the platform.
- Docs: social links section lists `obscura` and the missing `glass`, and explains rel="me". Example site: obscura.md link after GitHub.
- Tests: test/social-icons.test.ts renders each theme's icons (mark, rel); config and recover tests.

- Screen readers announce the obscura link as "Made with Obscura" (aria-label); other platforms keep their platform name.

- The triangle of the mark at 60% opacity instead of 35%: at icon size next to solid icons, 35% almost disappeared.
