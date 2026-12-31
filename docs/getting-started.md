# Getting Started

This guide gets you from zero to a running portfolio in five steps. You'll need [Node.js](https://nodejs.org/) 22 or later and a terminal. Obscura is used and tested on macOS and Linux; on Windows it hasn't been tried yet, so [tell us](https://github.com/jemayer/obscura/issues) how it goes.

## 1. Clone and Install

```bash
git clone https://github.com/jemayer/obscura.git my-portfolio
cd my-portfolio
npm install
```

That gives you the Obscura engine, the built-in themes, and the example content. To keep your site in a GitHub repository of your own, you can [fork Obscura instead](updating.md#optional-fork-instead-of-clone).

## 2. Initialise the Example Site

```bash
npm run init
```

This creates `site/` with two sample galleries, an empty one for blog photos (`post-assets`), a few blog posts, and pages. Everything under `site/` is yours to edit, except for the example photos:

> **Replace the example photos before you publish.** All pictures in the example content are © Jens Comiotto-Mayer, all rights reserved, and only there to show what's possible. Remove them or replace them with your own before your site goes online ([details](../examples/default-site/PHOTOS-LICENSE.md)).

`npm run init` only works while `site/` is empty or doesn't exist, so it never overwrites anything of yours. If you prefer to start from scratch, skip it and create `site/config/site.yaml` and `site/config/galleries.yaml` yourself: the build needs both files. See [Configuration](./configuration.md) and [Gallery Configuration](./content-model.md#gallery-configuration).

## 3. Add Your Content

### Photos

Create a gallery by adding an entry to `site/config/galleries.yaml`:

```yaml
galleries:
  - slug: street
    title: "Street Photography"
    description: "Moments from the city"
    listed: true
```

Then drop your photos into the matching folder:

```bash
mkdir -p site/content/photos/street
cp ~/Pictures/best-of/*.jpg site/content/photos/street/
```

Obscura handles the rest — resizing, WebP conversion, thumbnails, EXIF extraction. When you build, it auto-generates a sidecar YAML file for each photo, pre-filled with whatever metadata your camera embedded.

### Blog Posts

Create a Markdown file in `site/content/posts/` with a bit of frontmatter:

```markdown
---
title: My First Shoot
date: 2026-03-20
tags:
  - street
summary: A morning walk through the city with a camera.
---

Your text goes here. You can embed photos from any gallery
using a shortcode:

{{< photo "street/morning-light" >}}
```

The welcome post created by `npm run init` has a working example you can use as a starting point.

### Homepage and Pages

The example texts talk about Obscura, not about you. Replace them in `site/content/pages/`: `index.md` is the text on the homepage (delete the file if you don't want one), `about.md` and `contact.md` are the pages in the menu. The title and subtitle are in `site/config/site.yaml`.

## 4. Fill In Your Metadata

The sidecar editor shows your photos one by one, with a preview, so you can add title, location, caption and tags: the things your camera doesn't know.

```bash
npm run sidecar -- --build
```

With `--build` it builds the site first, so new photos have their sidecars and images, and builds again when you quit if you changed anything. Move between photos with ↑↓, press Tab to edit the fields, and `q` to quit. Changes are saved as you go, and `u` undoes the last one. Location and tags suggest what your other photos already use. The [Sidecar Editor guide](sidecar-editor.md) explains every key and option.

You can also edit the YAML files by hand if you prefer (e.g., `site/content/photos/street/photo-name.yaml`).

## 5. Build and Preview

```bash
npm run dev
```

Open http://localhost:3000. Your site rebuilds automatically when you change files — photos, posts, and pages alike.

When you're happy, build for production:

```bash
npm run build
```

The output lands in `dist/` — plain static files ready to deploy anywhere. Subsequent builds are faster because processed images are cached — only new or modified photos are re-processed. If you ever need a guaranteed-fresh build, use `npm run build:clean`.

## What's Next

- **Deploy your site** — rsync to your own server, or push to GitHub Pages, Netlify, or Cloudflare Pages. The [Deployment Guide](./deployment.md) walks through each option.
- **Customise your config** — Edit `site/config/site.yaml` to set your site title, URL, and display preferences:
  ```yaml
  base_url: https://yoursite.com
  title: "Your Name Photography"
  subtitle: "Landscapes & Portraits"   # optional tagline
  language: en                          # language of your texts: en, de, …
  license: CC-BY-4.0
  default_photographer: Your Name
  ```
  [Configuration](./configuration.md) covers all the options.
- **Write a blog post** — Create a Markdown file in `site/content/posts/` and use photo shortcodes to embed your images. The welcome post shows you how.
- **Change the look** — Switch to another built-in theme, or make a copy of one and modify it freely. See the [Theming Guide](./theming.md).
- **Stay up to date** — `git pull && npm install`. See [Updating Obscura](./updating.md).

## Project Structure

```
my-portfolio/
├── site/                  # ← YOUR site (created by npm run init)
│   ├── config/            #    Site settings
│   │   ├── site.yaml
│   │   └── galleries.yaml
│   ├── content/           #    Your content
│   │   ├── photos/        #    Photo galleries (images + sidecar YAML)
│   │   ├── posts/         #    Blog posts (Markdown)
│   │   └── pages/         #    Static pages (about, contact, homepage)
│   └── themes/            #    Your custom themes (override built-in ones)
├── themes/                # Built-in themes: editorial (default), kiezkicker, newspaper, boutique
├── src/                   # Obscura engine (TypeScript)
├── dist/                  # Generated site (gitignored)
└── .cache/                # Build cache (gitignored)
```

**What's yours:** `site/`. It isn't tracked in Obscura's repository, so updates never touch your content or custom themes.

**What's Obscura's:** `src/`, `examples/`, `themes/`, `package.json`, `docs/`. These are updated when you pull from upstream.

### A Note on Photos and Git

Original photo files (JPEG, PNG, TIFF, WebP) in `site/content/photos/` are **gitignored** to keep the repository small — a portfolio of 100 photos could easily exceed 2 GB. Everything else under `site/` — sidecar YAML files, config, posts, pages, custom themes — is *not* ignored and can be committed if you choose to (e.g., for CI deployment or managing your project as a fork).

This means:
- Your photos live on your local machine (back them up separately — cloud storage, NAS, external drive)
- A fresh clone of your repo won't have the images until you copy them back into `site/content/photos/`
- The build warns about sidecars whose photo is missing and carries on: those photos are not on the site until you copy them back. A post, page or other text that embeds a missing photo does stop the build
- Renaming a photo leaves its old sidecar behind, so [rename the `.yaml` file along with it](content-model.md#renaming-or-deleting-a-photo)
