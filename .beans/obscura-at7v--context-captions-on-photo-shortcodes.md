---
# obscura-at7v
title: Context captions on photo shortcodes
status: draft
type: feature
priority: low
created_at: 2026-10-04T11:58:58Z
updated_at: 2026-10-04T11:59:12Z
blocked_by:
    - obscura-tx5s
---

## Idea

An optional `caption="…"` parameter on the `photo` shortcode overrides the
sidecar caption **in that place only**, for both standalone photo cards and
tiles inside a mini gallery (obscura-tx5s), including the lightbox slide:

```markdown
{{< photo "brooklyn-bridge" caption="Walking home at dusk" >}}
```

If no caption is given, the sidecar caption is used as today.

## Why

The same photo often needs different words in different stories: a post about
light, a post about a trip. The photo-essay idea (obscura-e8vp) asks for exactly
this.

## Boundaries

- The photo's own page and sidecar are untouched. The override is contextual,
  so it does not conflict with obscura-4kh4's "a ref never overrides metadata"
  rule, which protects canonical pages.
- Plain text only (no Markdown inside captions). `\"` is the only escape, and the
  caption is HTML-escaped on output.
- The lightbox reads the caption from a data attribute on the tile instead of the
  photo record.

## Estimate

Roughly +20–30% of the mini gallery feature. This is cheap once shortcodes are
parsed in remark (obscura-tx5s), so it depends on that work.
