---
# obscura-lbt2
title: Mastodon discussion thread as blog post comments
status: draft
type: feature
priority: normal
created_at: 2026-03-16T18:32:49Z
updated_at: 2026-03-16T18:55:49Z
---

Allow a blog post to reference a Mastodon discussion via frontmatter (e.g. fediverse_discussion: https://mastodon.social/@user/123). Client-side JS fetches replies using the public Mastodon API (/api/v1/statuses/:id/context) and renders them as comments below the post. No auth needed for public posts. Well-established pattern in the static site community.

## Research & Design Notes

### Workflow
1. Author publishes a blog post
2. Author posts about it on Mastodon (manually)
3. Author copies the Mastodon post ID back into the blog post's frontmatter
4. Replies to that Mastodon post become the blog's comments

### Frontmatter shape
```yaml
mastodon_discussion:
  host: mastodon.social
  id: "109926960604430691"
```

### Comment card UI (per comment)
- Avatar (links to commenter's Fediverse profile)
- Display name + instance badge (e.g. "mastodon.social")
- Timestamp (links to the original reply on Mastodon)
- Comment body (HTML-rendered, with custom emoji support)
- Interaction counts (favorites, boosts)
- Original poster gets a distinct visual indicator (e.g. checkmark or accent color)

### Technical approach
- Client-side JS calls `/api/v1/statuses/{ID}/context` (public Mastodon API, no auth needed)
- Parse `descendants` array from the response
- Sanitize HTML with DOMPurify (critical — rendering third-party HTML)
- Render comment cards into the DOM
- Use a "Load comments" button rather than auto-loading (reduces Mastodon server load, respects privacy, suits image-heavy photography sites)

### Files to touch
- `src/types.ts` — add optional `mastodon_discussion` to `BlogPostFrontmatter`
- `themes/editorial/templates/blog-post.html` — conditional comments section
- `themes/editorial/assets/js/comments.js` (new) — fetch + render logic with DOMPurify
- `themes/editorial/assets/css/style.css` — comment card styles (avatar, name, body, meta), dark/light aware

### Reference implementations
- https://cassidyjames.com/blog/fediverse-blog-comments-mastodon/ (auto-load, polished UI with instance badges)
- https://carlschwan.eu/2020/12/29/adding-comments-to-your-static-blog-with-mastodon/ (button-click loading, DOMPurify)
- https://jan.wildeboer.net/2023/02/Jekyll-Mastodon-Comments/ (Jekyll, semantic HTML with schema.org microdata)
