---
# obscura-fbhy
title: Kiezkicker theme (fanzine)
status: completed
type: feature
priority: normal
created_at: 2026-12-18T22:37:09Z
updated_at: 2026-12-18T23:11:49Z
---

Second built-in theme, themes/kiezkicker/: a 90s/2000s Kiez fanzine look (paper, photocopy, tape, label maker, typewriter, punk) in brown/red on off-white. Self-contained copy of editorial, reshaped (no theme inheritance: themes stay independent). Requires galleries in the homepage context and a test suite that builds the sample site with every built-in theme, including a recovery round trip.

Design: docs/superpowers/specs/2026-12-18-kiezkicker-theme-design.md

- [x] Design doc approved
- [x] Implementation plan (docs/superpowers/plans/2026-12-18-kiezkicker-theme.md)
- [x] Task 1: theme-contract suite
- [x] Task 2: round trip per theme
- [x] Task 3: core data + scaffold
- [x] Task 4: fonts, tokens, frame
- [x] Task 5: homepage cover
- [x] Task 6: galleries, index, tag/location pages
- [x] Task 7: photo page card + stickers
- [x] Task 8: blog, pages, sticker walls, 404
- [x] Task 9: responsive + visual pass
- [x] Task 10: docs + ticket wrap-up

## Summary of Changes

- New built-in theme `themes/kiezkicker/`: a self-contained copy of editorial, reshaped into a 90s Kiez fanzine. Ransom-note title, tape stripes, homepage as a zine cover with masthead, issue line, hero cut-outs, NEU! sticker and contents teaser; pasted-in thumbnails with label-maker captions (grid and masonry); gallery index as an "Inhalt" table of contents; photo page with a "Karteikarte · Foto" index card, German date stamp and tag stickers; sticker walls for tags and locations; typewritten blog and pages; ABSEITS! 404; Flutlicht dark mode with a ⚽ toggle. Fonts are bundled (Anton, Courier Prime, Special Elite, Stardos Stencil) with their licences. Photos are never filtered or transformed (tested).
- Core: the homepage gets `galleries` (listed, in config order), every page gets `build_month`.
- Tests: a theme-contract suite and the recovery round trip run for every built-in theme; a Kiezkicker suite covers its markup.
- Responsive pass: all page types at 320–1440px in both modes, with a scripted audit (overflow, clipping, contrast, tap targets, nav).
- Docs: theming guide (Kiezkicker, complete template list, new variables, rules every theme must follow), README, content model, changelog.
