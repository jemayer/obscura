---
# obscura-k82x
title: 'Editorial and Newspaper: same caption height for every photo in the lightbox'
status: completed
type: feature
created_at: 2027-01-01T01:48:24Z
updated_at: 2027-01-01T01:48:24Z
---

The caption wrapped depending on the photo, from two to four rows on phones, and could cover the photo's lower edge, as the space for it was fixed at 80px (found in obscura-j2bc).

- [x] One line for every photo, on phones (below 48em) two: title and link, below them the data
- [x] Data that doesn't fit is left out: camera, date, photographer, licence, place, in this order, as in Kiezkicker (obscura-9ayt). On phones, the last item stays
- [x] The photo leaves the room the caption needs
- [x] Tests in both themes, READMEs

## Summary of Changes

Measured with 316 photos of a real site from 320 to 1440px in Chromium, Firefox and WebKit: one height per theme and layout, and no caption covers its photo. At 390px, up to 3 titles end in dots, at 320px 8 to 30, depending on theme and browser. Newspaper's wide type leaves little room on phones: at 320px it mostly shows only the place.
