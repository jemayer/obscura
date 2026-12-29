---
# obscura-tfa5
title: RSS feed shows raw Markdown and photo shortcodes for posts without a summary
status: completed
type: bug
priority: normal
created_at: 2026-12-29T19:39:38Z
updated_at: 2026-12-29T19:41:33Z
---

## Problem

Without a `summary`, the feed's description is the first 50 words of the post's Markdown source, in all three themes: photo shortcodes, link addresses, backticks and asterisks show up in feed readers. Reported by John Daily (macintux) in PR #21, checked on `main` on 2026-12-29.

## Decision

Obscura makes a plain-text excerpt for each post, `post.excerpt`, and the built-in feed templates use it when there is no `summary`. Custom themes can use it too; until they do, their feed stays as it is.

## Todo

- [x] `post.excerpt`: readable text, first 50 words, without photo shortcodes
- [x] Shortcode examples in inline and fenced code stay readable
- [x] All three `feed.xml` templates use it
- [x] Tests for the excerpt and for the feed of every theme
- [x] Docs: content-model.md, theming.md

## Summary of Changes

- `src/excerpt.ts`: the first 50 words of a post as plain text, without photo shortcodes; shortcodes in inline and fenced code stay as written, as on the page.
- `post.excerpt` in all templates; the three built-in `feed.xml` use it when there is no `summary`. The `truncatewords` filter stays for custom themes.
- Built with the example site: with summaries the feed is identical to before; without them it shows readable text.
- Found on the way, not changed: a shortcode example in code must name an existing photo, or the build stops with "Photo not found".
