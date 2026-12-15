---
# obscura-c5ha
title: Tag index page and tag linking
status: draft
type: feature
priority: low
created_at: 2026-03-12T07:29:21Z
updated_at: 2026-03-12T07:29:21Z
parent: obscura-vq9f
---

## Problem

Blog posts already support tags in their frontmatter, but tags are currently decorative — they aren't linked anywhere and there is no tag overview/index page.

## Possible Scope

- **Tag links on posts**: Each tag on a blog post should link to a tag page showing all posts with that tag
- **Tag index page**: A `/blog/tags/` overview listing all tags, possibly with post counts
- **Tag pages**: Individual `/blog/tags/<tag>/` pages listing posts for that tag
- **Photo tags**: Photo tags already link to tag pages — blog tag pages could potentially coexist or be unified

## Open Questions

- Is this actually needed? For low-volume blogs it might add clutter without value
- Should blog tags and photo tags be separate namespaces or unified?
- What's the minimum number of tags/posts before generating these pages?
