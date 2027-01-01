---
# obscura-wllx
title: 'Editorial: link underline lost at the edge of the dark text marker'
status: completed
type: bug
created_at: 2027-01-01T14:23:00Z
updated_at: 2027-01-01T14:23:00Z
---

In dark mode, the underline of a link inside the text marker (obscura-71y4) fell on the marker's lower edge, dark on black, so the link couldn't be told from the text around it.

- [x] Underline closer to the text, more marker below the text; dark mode only
- [x] Test

## Summary of Changes

New properties --marker-underline-offset and --marker-space-below. Checked in Chromium and WebKit, at 1x and 2x, with and without hover. An offset of 0 alone isn't enough: WebKit then draws the line through the letters.
