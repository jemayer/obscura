---
# obscura-u6vl
title: Draft and scheduled blog posts
status: draft
type: feature
priority: normal
created_at: 2026-03-05T13:15:50Z
updated_at: 2026-03-05T13:15:50Z
---

## Problem

Obscura currently publishes every Markdown file in `site/content/posts/`. There's no way to work on a post without it appearing on the site, and no way to prepare posts for future publication. Both are standard features in any publishing workflow.

## Requirements

### Draft posts
- Add a `draft: true` frontmatter flag for blog posts
- Draft posts are excluded from the build output entirely — no HTML page, no RSS entry, no sitemap entry
- Draft posts still participate in validation (shortcode references are checked) so the author catches errors early
- `npm run dev` could optionally include drafts (with a visual indicator) for preview purposes — configurable via a flag or environment variable

### Scheduled posts
- Posts with a `date` in the future are treated as scheduled — excluded from build output just like drafts
- The build compares the post date against the current date/time at build time
- A scheduled post automatically becomes live when the next build runs after its date passes
- This pairs naturally with a CI/CD setup: push a scheduled post, the daily/weekly build picks it up

## Considerations

- The post loader (`src/markdown.ts` or wherever posts are loaded) needs a filtering step
- Draft/scheduled status should be visible in the build summary (if that feature exists): "2 drafts, 1 scheduled"
- Photo shortcodes in drafts should still be validated but the referenced photos should not appear in "Recent Shots" or cross-reference back-links for unpublished posts
- Pages (`site/content/pages/`) could also support `draft: true` — worth considering but lower priority
