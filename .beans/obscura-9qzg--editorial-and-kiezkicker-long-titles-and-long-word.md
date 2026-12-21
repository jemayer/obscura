---
# obscura-9qzg
title: 'Editorial and Kiezkicker: long titles and long words stick out sideways on phones'
status: completed
type: bug
priority: normal
created_at: 2026-12-21T18:10:20Z
updated_at: 2026-12-21T18:25:29Z
---

## Problem

With long content, both built-in themes make pages scroll sideways on phones: the text or a box runs past the right edge of the window. The test fixture's short titles hide this; real sites have long titles and, in German, long compound words.

Found on 2026-12-21 while trying an automated layout check (parked as obscura-1o3j). The test site was built with:

- site title "Test Site of Jens Comiotto-Mayer: Photographs from Hamburg-Altona", a long subtitle, `language: de`;
- gallery title "Donaudampfschifffahrtsgesellschaftskapitänsmützen";
- post title "Rindfleischetikettierungsüberwachungsaufgabenübertragungsgesetz";
- photo title "Grundstücksverkehrsgenehmigungszuständigkeitsübertragungsverordnung", lens "Kleinbildsucherkameraweitwinkelobjektiv 21mm", location "Sankt Peter-Ording, Schleswig-Holstein, Bundesrepublik Deutschland";
- an extra tag "strassenfotografieinternational";
- on the about page a long URL without spaces.

## What sticks out (light and dark mode alike)

**Editorial**

- Photo page: title (`h1.photo-detail__title`), caption, metadata list (`ul.photo-meta`), back links. Up to 900px wide; the metadata and back link up to 1280px.
- Gallery page: the long gallery title, up to 900px.
- Blog post: the title, at every width up to 1920px.
- Blog index: a post link, up to 600px.
- About page: the long URL, up to 414px.
- Tag page: the long tag name, up to 414px.

**Kiezkicker**

- Homepage: the contents teaser (`li.kk-contents__item`), up to 414px.
- Photo page: title, caption, index card (`div.kk-card`), back links up to 414px; a tag sticker at 768px and on a phone held sideways (844×390).
- Blog post: the photo card title, up to 600px.
- About page: the long URL, up to 414px.

## Fix

Long words and URLs must wrap or hyphenate instead of widening the page: hyphenation with the page language (`hyphens: auto`, which works now that `<html lang>` is set) for text, `overflow-wrap` as the fallback for strings without break points, and boxes that may shrink (`min-width: 0` in grids and flex rows). Ordinary words must not break mid-word (see obscura-3gnx).

## Proof: screenshots required

The maintainer wants to **see** the fix, not only read that it is fixed. For every page listed above, in both themes:

- **Before and after** screenshots at 320, 375 and 414px, plus the widest width where it failed (e.g. 1920px for Editorial's post title, 844×390 for Kiezkicker's tag sticker), in light and dark mode.
- Built with the long content above, so the screenshots show the fix where it mattered.
- Put them where the maintainer can look at them side by side (e.g. an artifact page) and link them here and in the pull request.

## Todo

- [x] Reproduce with the long content; before screenshots
- [x] Fix Editorial
- [x] Fix Kiezkicker
- [x] After screenshots, side by side with the before ones, linked here and in the PR
- [x] Check that nothing else sticks out at 320–1920px (page width equals window width on every page)
- [x] Tests where a rule can be checked in the built CSS or HTML (e.g. `overflow-wrap` on titles)
- [x] Changelog

## Summary of Changes

**Proof (maintainer-only, private):** https://claude.ai/artifact/6ZJidG4xwFuEx4NmHjTdkR: 74 before/after pairs, full-page, same scale, the window edge marked: every page above at 320, 375 and 414px plus its widest failing width, light and dark. Before, all 74 stick out; after, none.

Measured besides: every page of both long-content test sites at 320, 375, 414, 600, 768, 900, 1024, 1180, 1280, 1440, 1920px and 844×390, light and dark. Before: 12 Editorial and 8 Kiezkicker page/mode combinations wider than the window; after: none.

**Fix, both themes:**

- `overflow-wrap: break-word` on `body`: a word breaks only when it fits nowhere.
- `h1`–`h3` hyphenate in the page language, only words of 12 letters or more (`hyphenate-limit-chars: 12 5 5`).
- Photo page grid with `minmax(0, …)` columns; Editorial's meta values may shrink; the photo card's caption row wraps and its title hyphenates.
- Kiezkicker: table of contents, index card rows and the card title may shrink; a tag sticker longer than the card breaks (shorter stickers still move to the next line whole).

Normal content looks as before (checked on the plain fixture). Kiezkicker's cut-out site title still breaks a word longer than the whole line between its letters on phones; that is its intended fallback.

**Tests:** theme contract: every built-in theme sets `overflow-wrap` on `body` (fails on main for both themes, passes now). **Docs:** theming guide rule "Long words", the shared checks list; changelog.
