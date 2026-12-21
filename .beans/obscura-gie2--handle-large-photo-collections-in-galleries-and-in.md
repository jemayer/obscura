---
# obscura-gie2
title: Handle large photo collections in galleries and index pages
status: draft
type: feature
priority: normal
created_at: 2026-03-05T13:42:22Z
updated_at: 2026-12-21T17:20:25Z
---

## Problem

As a photographer's portfolio grows, gallery pages, tag pages, and location pages can accumulate dozens or hundreds of photos. Currently all photos render into a single page — the browser loads every thumbnail at once. This degrades performance and overwhelms the viewer. The problem applies equally to curated galleries, tag indexes, and location indexes.

## Scenarios to Consider

- A street photography gallery with 200+ images over several years
- A popular tag like "portrait" aggregating across many galleries
- A location page for a city the photographer visits repeatedly

## Possible Approaches (not mutually exclusive)

### Lazy loading (progressive)
- Load thumbnail images only as they scroll into view (native `loading="lazy"` or Intersection Observer)
- Keeps the page as a single document — good for the "endless scroll" feel that suits visual browsing
- Minimal complexity, works with static HTML
- Doesn't solve the problem of a massive DOM if there are 500+ photo elements on the page

### Pagination
- Split large collections into pages of N photos (configurable)
- Clearer mental model: page 1 of 12
- Better for SEO (each page is a distinct URL)
- Feels less fluid for visual browsing — interrupts the flow

### "Load more" button
- Render the first N photos statically, then load subsequent batches via a button click
- Middle ground between lazy loading and pagination
- Requires some client-side JS to inject additional photo markup
- Could work with pre-rendered hidden markup that gets revealed (no fetch needed, fully static)

### Virtual/windowed rendering
- Only render DOM nodes for photos currently in the viewport
- Best for extreme scale (1000+ photos)
- Significantly more complex, requires JS, harder to make accessible
- Probably overkill for a photography portfolio

## Requirements

- Whatever approach is chosen, it should apply uniformly to gallery pages, tag pages, and location pages
- The threshold for activation should be configurable (e.g. `pagination_threshold: 50` in site config)
- Below the threshold, current behavior is preserved (all photos on one page)
- Must work with both grid and masonry layouts
- PhotoSwipe lightbox navigation should still feel seamless across the visible set

## Open Questions

- Should the approach differ between curated galleries (where order is intentional) and dynamic collections (tags/locations)?
- Is there a hybrid that works — e.g. lazy loading by default, with pagination as an opt-in for very large sets?
- How does this interact with "Recent Shots" on the homepage (which is already capped by `recent_shots_count`)?

## Note (2026-12-21): Newspaper theme

The Newspaper theme (obscura-uor3) lays out galleries as picture spreads of six photos each (Nunjucks `batch(6)`; each block splits 2 + 4 or 3 + 3 by orientation). Besides grid and masonry, pagination must keep these blocks whole: a page size that is a multiple of six, or a way for the theme to say where a page may break.
