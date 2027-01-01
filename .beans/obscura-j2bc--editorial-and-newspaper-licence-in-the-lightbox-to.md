---
# obscura-j2bc
title: 'Editorial and Newspaper: licence in the lightbox too faint'
status: completed
type: bug
created_at: 2027-01-01T01:17:55Z
updated_at: 2027-01-01T01:17:55Z
---

Found with axe in obscura-qrbv: the licence label in the lightbox caption had a contrast of 3.6:1 in Editorial and 4.49:1 in Newspaper; 4.5:1 is needed.

- [x] As in Kiezkicker (obscura-jmw2): no box, the licence ends the line of data after a middle dot, in the same colour. A Creative Commons licence stays a link
- [x] Tests in both themes, with the contrast on a white photo

## Summary of Changes

Checked with the example site at 320, 390, 768 and 1100px in Chromium (light and dark, axe: nothing left) and WebKit (light).

Found, not changed: both themes leave a fixed 80px below the photo, but the caption is taller when it wraps, so it can cover the photo's lower edge (Newspaper at 768px: 15px; tall photos on phones). In Editorial at 390px the caption is now one line (20px) taller. Kiezkicker measures the caption instead.
