---
# obscura-ymqx
title: Two photos in hero_image, for themes that open with a pair
status: completed
type: feature
priority: normal
created_at: 2026-12-31T15:02:35Z
updated_at: 2026-12-31T15:04:05Z
---

`hero_image` in site.yaml takes one photo or a list of two. Boutique's homepage opens with a landscape photo and an upright one beside it (obscura-rds3); other themes use the first.

- [x] Setting: one photo or a list of up to two, with warnings for everything else
- [x] Templates: `hero_second` beside `hero`; without the setting the newest upright photo
- [x] Recovery brings both back
- [x] Docs and tests

## Decisions

- One photo named: it stands alone, as before. Nothing named: Obscura picks both
- No theme settings: which photos open the homepage is content and stays true in every theme. Theme settings would need a declaration per theme, checks for typos and a rule for switching themes. Revisit with an ADR when several options really belong to one theme
- Not in the sidecars (`hero: true`): the order would be unclear, and the choice spread over many files

## Summary of Changes

- `src/hero-image.ts` reads the setting; `selectHeroPhotos()` picks whatever isn't named. Templates get `hero_second`
- Warnings: more than two photos, the same one twice, an empty entry, a name no photo has
- Recovery finds the second photo by `img.hero__second-image`
- No built-in theme shows the second photo yet; Boutique follows (obscura-rds3)
