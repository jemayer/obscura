---
# obscura-e8vp
title: Photo essays / story collections
status: draft
type: feature
priority: low
created_at: 2026-03-05T13:15:00Z
updated_at: 2026-03-05T13:15:00Z
---

## Problem

Obscura currently has two content shapes: galleries (curated sets of photos) and blog posts (prose that can reference photos via shortcodes). But there's a gap between them — a **photo essay** or **story**: a curated sequence of photos with narrative text woven between them. Think of it as a visual longform piece where photos are the backbone and text provides context, not the other way around.

This is a staple format for documentary and travel photographers. Magazines like National Geographic, LensCulture features, and personal projects often take this form.

## Requirements

- A new content type: **story** (or "essay" — naming TBD)
- Lives in `site/content/stories/` as a Markdown file with YAML frontmatter
- Contains a sequence of photo references interleaved with Markdown text
- Each photo reference can optionally include an inline caption that overrides the sidecar caption (context-specific)
- Stories appear on their own index page (e.g. `/stories/`) and have individual permalink pages
- Photos referenced in stories participate in the cross-reference graph (back-links on photo pages)
- Stories can be linked from blog posts and vice versa

## Design Considerations

- The rendering should feel distinct from a blog post — more visual weight, less "article" feeling
- Full-width photos interspersed with narrower text blocks is a common pattern for this format
- Consider whether stories should support different photo layout modes (single full-width, side-by-side pairs, grids)
- This is a significant content model addition — deserves an ADR before implementation

## Open Questions

- Should stories have tags? Dates? Or are they more like timeless portfolio pieces?
- How does this interact with the homepage "Recent Shots" — should story photos appear there?
- What's the Markdown/shortcode syntax for the interleaved format? Could reuse `{{< photo >}}` or introduce a richer block syntax
