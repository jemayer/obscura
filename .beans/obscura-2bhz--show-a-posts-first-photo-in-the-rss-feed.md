---
# obscura-2bhz
title: Show a post's first photo in the RSS feed
status: draft
type: feature
created_at: 2026-12-29T19:44:11Z
updated_at: 2026-12-29T19:44:11Z
---

## Idea

The feed shows only text: the `summary`, or `post.excerpt` (obscura-tfa5). For a photography site, each post could also show its first photo. The whole post in the feed is the bigger alternative; one photo keeps the feed visual while people still visit the site for the rest.

## To decide

- [ ] One photo per post, or the whole post
- [ ] How to embed it: an `<img>` in the description, `enclosure` or `media:content`; check what common feed readers show
- [ ] Format and size: Obscura only generates WebP; which readers don't show it?
- [ ] Hidden photos (`listed: false`) that a post embeds: show them in the feed or not
- [ ] Always on, or a setting

Photo addresses must be complete (`absurl`), also with a sub-folder in `base_url`.
