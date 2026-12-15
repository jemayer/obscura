---
# obscura-asov
title: Handle large blog post collections
status: draft
type: feature
priority: low
created_at: 2026-03-12T07:28:50Z
updated_at: 2026-03-12T07:28:50Z
parent: obscura-vq9f
---

## Problem

As a blog grows, the post overview page will accumulate many entries. Unlike photo galleries (covered in obscura-gie2), this is less a performance problem and more a layout/UX question.

## Questions to Resolve

- **Pagination**: Should the blog index paginate after a threshold? If so, what threshold? (e.g., 20 posts per page)
- **Yearly archives**: Should posts be grouped by year, or should a separate yearly archive page be generated?
- **Threshold-based activation**: These features should only activate when there are enough posts to warrant them — a blog with 5 posts doesn't need pagination or archive pages. What's the right threshold?
- **Navigation**: How do users move between pages/years? Numbered pagination, prev/next, or archive sidebar?

## Relationship to obscura-gie2

obscura-gie2 covers large photo collections (lazy loading, pagination for galleries/tags/locations). This bean covers the blog-specific UX, which has different considerations — blog posts are textual list items, not visual thumbnails, so the layout tradeoffs differ.
