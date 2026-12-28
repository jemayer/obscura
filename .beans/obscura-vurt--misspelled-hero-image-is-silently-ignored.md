---
# obscura-vurt
title: Misspelled hero_image is silently ignored
status: completed
type: bug
priority: low
created_at: 2026-12-11T19:43:59Z
updated_at: 2026-12-28T22:01:21Z
---

Found during the test-suite review, 2026-12-11.

If `hero_image` in `site/config/site.yaml` doesn't match any photo (typo, renamed or deleted photo), `selectHeroImage()` in `src/rendering.ts` silently falls back to auto-selection. The build gives no hint, so the photographer may not notice that their chosen hero isn't used. `test/hero-image.test.ts` ('falls back to auto-selection when configured hero image is not found') locks in the fallback, but not the silence.

Status draft: **needs a maintainer decision** on how loud this should be:
- warn and fall back (fits "warn and continue" in the error policy), or
- hard error (like a missing shortcode), or
- keep silent.

Note: since obscura-tg22, `build.ts` already calls `slugIndex.resolve(siteConfig.hero_image)` (to warn about outdated slugs) and swallows "not found". A warning would go right there.

## Todo
- [x] Decide the behaviour: warn and fall back
- [x] Implement in `src/build.ts` (the try/catch around `slugIndex.resolve(hero_image)`)
- [x] Test: unknown hero_image produces the decided warning/error
- [x] Docs: `hero_image` in `docs/configuration.md`, "Hero Image"

**Decision (maintainer, 2026-12-28):** a warning; the automatic hero image is used as before.

## Summary of Changes

The build and `validate` warn when `hero_image` names no photo or several (`heroImageWarnings()` in `src/config-warnings.ts`), or is a number. The automatic hero image is used as before.
