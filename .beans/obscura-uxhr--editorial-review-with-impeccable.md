---
# obscura-uxhr
title: 'Editorial: review with impeccable'
status: completed
type: task
priority: normal
created_at: 2027-01-01T01:57:08Z
updated_at: 2027-01-01T14:00:48Z
---

Review of the Editorial theme with impeccable (critique, detector, by eye), as done for Kiezkicker and Boutique.

- [x] Review: detector, accessibility and screenshots at desktop and phone widths, light and dark
- [x] Maintainer picks what to change: everything (2027-01-01)
- [x] Changes, tests and docs

## Findings (2027-01-01)

Measured in Chromium on the example site. Fix first:

- [x] Small grey text too faint: 3.4:1 light, 2.8:1 dark (--color-text-tertiary); light accent links 3.9:1. Needs 4.5:1
- [x] Tap targets on phones: layout buttons 17px, social icons 16px, theme button 24px, burger 32px wide, tags and back link 15-18px high. Needs 44px
- [x] Photo page: portrait photos taller than the window (1056x1585 at 1440x900)

Worth fixing:

- [x] Photo page on phones: doubled side margins (294px photo at 390, 342px in the gallery)
- [x] Tag and location cards: text over bright photos down to 2.3:1
- [x] Cmd/Ctrl-click on a photo opens the lightbox, not a new tab
- [x] Links in text marked by colour alone
- [x] prefers-reduced-motion ignored
- [x] Phone menu: Tab never reaches the close button
- [x] Gallery text runs the full window width (1392px lines)
- [x] Homepage intro justified: gaps between words on phones
- [x] Hover title on photos doesn't appear on keyboard focus
- [x] Active layout button not announced (aria-pressed)
- [x] Blocked localStorage: scripts throw, layout buttons dead

Polish:

- [x] Hero: hard upper edge of the blurred band
- [x] Lightbox: page text shows through the background
- [x] 404 page without h1
- [x] Phone menu: entries 5 and 6 appear before the first
- [x] Dark link colour differs between system and button (#e0906e / #d4a898)
- [x] Dots between tags invisible
- [x] Tags on posts are not links
- [x] Posts end without a way on
- [x] Headings: text-wrap balance
- [x] html font-size 16px overrides the browser's text size

## Summary of Changes

Everything above is fixed, in the theme's own look. Decisions worth a look at review:

- Photo page: upright and square photos fit into the window; from 64em the text stands beside them. Landscape photos keep the full width
- New: links to the previous and next photo (not in the findings, only asked as a question there). Hidden photos and unlisted galleries don't get them
- Two earlier decisions reversed: gallery texts no longer span the window; the homepage intro is justified only from 48em
- Gallery title and text (maintainer's choice from mocks, 2027-01-01): one centred column of 51.25rem, on the overview too; from 48em 18px, justified, hyphenated like the homepage intro. Photos in the text are centred on it
- The hero's blurred band became a gradient without an edge; new README screenshot
- Small text is 12px instead of 11px
- Kept: site title in the header and on the hero (the header stays visible while scrolling)

Checked in Chromium and WebKit at 320, 375, 768, 1024, 1440 and 1920px, with long words and slow photos. Not checked in Firefox.

Known, on main too: in WebKit at 320px, a 66-letter word in a gallery title sticks out on an English site. A 12-entry menu is too wide at 768px.

- [x] Maintainer has looked at it (2027-01-01)
