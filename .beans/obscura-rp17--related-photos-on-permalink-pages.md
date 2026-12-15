---
# obscura-rp17
title: Related photos on permalink pages
status: draft
type: feature
priority: normal
created_at: 2026-03-05T13:15:15Z
updated_at: 2026-03-05T13:15:15Z
parent: obscura-vq9f
---

## Problem

A photo's permalink page is currently a dead end — the visitor sees the photo, its metadata, and back-links to referencing blog posts. There's no invitation to keep exploring. Photography portfolios thrive on serendipitous discovery: "you liked this street photo? Here are more like it."

## Requirements

- On each photo permalink page, show a "Related Photos" section below the main content
- Relatedness can be determined by:
  - Shared tags (strongest signal)
  - Same gallery (weaker but relevant — proximity in a curated set implies relationship)
  - Same location
- Show 4-6 related photos as thumbnails linking to their permalink pages
- If no related photos are found (e.g. a photo with no tags in a small gallery), gracefully omit the section rather than showing an empty state

## Considerations

- This is a build-time computation, not client-side — the cross-reference graph and tag data already exist in the build context
- The relatedness algorithm should be simple and deterministic (e.g. score by overlapping tags, break ties by date)
- Could be implemented as a Nunjucks partial that the photo template includes
- Keep it lightweight — don't over-engineer the scoring. A simple tag overlap count is a great v1
