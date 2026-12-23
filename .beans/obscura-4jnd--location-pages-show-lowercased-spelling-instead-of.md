---
# obscura-4jnd
title: Location pages show lowercased spelling instead of the stored one
status: scrapped
type: bug
priority: normal
created_at: 2026-12-23T08:53:07Z
updated_at: 2026-12-23T10:39:12Z
---

## Problem

`buildLocationPages` (src/locations.ts) groups photos by `slugifyLocation` and displays the first spelling seen, **lowercased**. Sidecars store locations capitalised (coma.photography: all 26 locations look like `Hamburg, Germany`), so the location index and location pages show `hamburg, germany` while photo pages show `Hamburg, Germany` (e.g. themes/editorial/templates/photo.html:122).

## Fix

Display the spelling most photos in the group use (ties: first seen), without lowercasing. Tags stay as they are (lowercase by convention, see `buildTagPages`).

## Tasks

- [ ] Pick the most common spelling per location slug in `buildLocationPages`
- [ ] Tests: mixed spellings in one group, tie-break, single spelling unchanged
- [ ] Check all three built-in themes' location index/page output
- [ ] Docs/CHANGELOG entry

## Reasons for Scrapping

Not a bug: lowercase location pages are a design choice. `src/locations.ts` lowercases location page names on purpose, like tags (since 06d3223). Editorial and Kiezkicker show them lowercase to match their tag pages (`location: hamburg, germany` next to `tag: street`). Newspaper capitalises them again with `text-transform: capitalize` on `.np-name`, which a theme test pins.

Known side effect, left for later: in Newspaper, CSS capitalisation of the lowercased name turns acronyms and mixed case into "Usa" or "Mcleod". None of the current locations on coma.photography has that shape. If it ever matters: also give themes the stored spelling, so Newspaper can show it unchanged.
