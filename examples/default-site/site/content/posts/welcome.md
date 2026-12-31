---
title: Welcome to Obscura
date: 2026-02-28
tags:
  - obscura
  - getting started
summary: Your photography portfolio is ready. Here's how to make it yours.
---

Welcome to **Obscura** — a static site generator built for photographers. This is a sample blog post to show you how everything works. You're looking at rendered Markdown with a photo shortcode embedded below.

## Photo Shortcodes

You can reference any photo from your galleries inside a blog post.

{{< photo "sample-01" >}}

The shortcode pulls in the photo as a styled card with its metadata. You can use either the bare filename slug (like above) or the full `gallery/photo` form.

## What's Next

1. Replace the sample photos in both galleries, `sample` and `usa`, with your own.
2. Edit `site/config/site.yaml` to set your site title and URL.
3. Create your galleries in `site/config/galleries.yaml`.
4. Write blog posts in `site/content/posts/`.
5. Run `npm run build`.
6. Deploy.

While you work, `npm run dev` serves your site at [localhost:3000](http://localhost:3000/) and rebuilds it every time you change a file. Reload the page to see the result.

You may also try out other themes by setting `theme:` in `site/config/site.yaml` to `editorial` (the default), `kiezkicker`, `newspaper` or `boutique`. Then rebuild and see which one suits your photos best.

Check out the [Getting Started guide](https://github.com/jemayer/obscura/blob/main/docs/getting-started.md) for more details. Happy shooting.

_Please remember: All images are © Jens Comiotto-Mayer (all rights reserved) and only here to show how things work. Give your own shots a home they deserve!_
