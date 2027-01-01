---
# obscura-67rd
title: 'Kiezkicker: a livelier homepage on phones'
status: completed
type: feature
priority: normal
created_at: 2027-01-01T18:02:29Z
updated_at: 2027-01-01T20:03:43Z
---

On phones the homepage opens with a small title and a plain list of three galleries. Chosen from three mocks (2027-01-01): galleries as taped prints.

Below 48em only; wider screens must stay pixel-identical:

- [x] Title as wide as the column (long titles: not smaller than today, wrap as before)
- [x] Order: title, cover photo, homepage text, galleries, recent shots (CSS only, so the text isn't lost below 8-10 galleries)
- [x] All galleries as taped prints in a zigzag, with number, count and title strip
- [x] Full-width double lines after the text and before Recent Shots
- [x] Without homepage text or cover photo it still looks right
- [x] Tests, README, checked in Chromium and WebKit from 320px, light and dark

Known: screen readers and the Tab key reach the galleries before the text, as the HTML order stays.

- [x] Cover caption on phones: place and year on a line of their own (no dot)

## Summary of Changes

Below 48em, Kiezkicker's homepage now has a title as wide as the column, the homepage text before the galleries, and every gallery as a taped print with its first photo, number, count and title strip. Double lines run edge to edge after the cover, after the text and before Recent Shots. The cover caption puts place and year below the title; long ones wrap and are never trimmed. Wider screens look the same as before and load no extra photos. Not checked on a real iPhone.
