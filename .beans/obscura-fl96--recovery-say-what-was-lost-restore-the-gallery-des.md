---
# obscura-fl96
title: 'Recovery: say what was lost, restore the gallery description'
status: completed
type: bug
priority: low
created_at: 2026-12-28T15:51:00Z
updated_at: 2026-12-28T18:28:27Z
---

Recovery drops settings without saying so; `recovery-report.md` can read "None. Everything detected was extracted." Sites on the defaults look the same afterwards, so it is easy to miss.

- **Gallery `description`** is lost when the gallery has an `index.md`: themes show that text instead, and `parseGalleryPage()` reads only `.page-subtitle`. The page still has it in `og:description`.
- **Not recovered and not reported:** `recent_shots_count`, `gallery_default_layout`, `photo_display_fields`, `lightbox_display_fields`, `images`.

Gallery `layout`: obscura-72c6. Default photographer: obscura-1ux5. Found in the documentation review (obscura-4n29, A4).

## Todo
- [x] Read the description from `og:description` when `.page-subtitle` is missing
- [x] List the settings to check by hand in `recovery-report.md`
- [x] Round-trip test: a gallery with both description and `index.md`
- [x] `docs/cli.md`: what recovery does and does not extract

- [x] src/recover/report.ts:49 says hidden photos are recovered when something 'links to them'; it takes a photo shortcode or hero_image, an ordinary link isn't enough (found in obscura-hbxg)

## Summary of Changes

- A gallery description is read from `og:description` when the page shows no `.page-subtitle` (galleries with an `index.md`); a round-trip test covers every built-in theme.
- `recovery-report.md` always has a section "Check by hand" with the settings recovery never restores, including `allow_config_edits` and the gallery `layout`. It no longer claims that everything was extracted.
- The report says correctly how hidden photos are found: photo shortcode or `hero_image`, not an ordinary link.
- Updated `docs/cli.md` and the recovery hooks in `docs/theming.md`.
