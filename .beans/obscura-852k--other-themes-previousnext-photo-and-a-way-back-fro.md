---
# obscura-852k
title: 'Other themes: previous/next photo and a way back from posts'
status: completed
type: feature
priority: normal
created_at: 2027-01-01T11:12:33Z
updated_at: 2027-01-01T14:34:46Z
---

The maintainer likes both links in Editorial (obscura-uxhr) and wants them in every theme (2027-01-01).

- [x] Previous/next photo on the photo page: Boutique, Kiezkicker, Newspaper
- [x] Link to all posts at the end of a post: Kiezkicker, Newspaper (Boutique has one)
- [x] Same rule as in Editorial: hidden photos and unlisted galleries get no previous/next links
- [x] Each in the theme's own look and wording; tests and theme READMEs

## Summary of Changes

- Boutique: links in headline type beside the button back to the gallery, on phones two arrows.
- Kiezkicker: typed links opposite the way back, on phones two cut-out arrows; a post ends with a link to all posts. The two thin lines on the photo page are gone, and on wide windows "Referenced in" stands under the caption, beside the card.
- Newspaper: the gallery's "continued" line, by picture number, on phones only the number; a post ends with a link to all posts in the Journal. The links in that line are now 44px high, on gallery pages too.
- All four themes, Editorial included: the links always stand beside the way back. A long gallery title wraps there; on phones it ends in dots after two lines.
- Hidden photos and unlisted galleries get no previous/next links.
- Shared tests in test/theme-contract.test.ts, for every theme; Editorial's own copies removed. The layout was measured in Chromium and WebKit from 320 to 1440px, not in Firefox.
