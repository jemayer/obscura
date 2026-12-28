# Obscura

**A static site generator built for photographers only.**

*Less webpack, more f-stop.* Drop your photos into folders, write in Markdown, invoke `npm run build`, and get a fast, beautiful portfolio site you can host everywhere. Get back in the driver's seat!

[Project Homepage](https://obscura.md)

![Screenshot of the Obscura project homepage](/docs/assets/homepage-01.webp)

## Why Obscura?

Most static site generators are built for developers. Obscura is built for photographers. No plugins to install, no wild frontmatter gymnastics – you are not fighting that generic tool into doing what you need! The entire design, from the image pipeline to the content model, serves a single use case: **publishing your photography on the web.**

Keep your photos in folders, organised by gallery. Obscura reads EXIF data from your images, generates responsive WebP variants at multiple breakpoints, builds a gallery with a full-screen lightbox viewer, and produces plain static files you can host anywhere.

Your content lives in Markdown and YAML. Your site belongs to you.

## The sidecar editor

Your camera knows the shutter speed. It doesn't know where you were, what happened, or what the photo means. `npm run sidecar` is where you add that: a full-screen terminal editor that shows each photo with a preview, next to its title, location, caption and tags.

- **See the photo while you write**: real previews in Ghostty, Kitty, iTerm2 and WezTerm, coloured blocks elsewhere.
- **Saves as you go**, with undo.
- **Suggests** the locations and tags you already use.
- **Finds the work**: which galleries and photos are still incomplete, sorted by name, date or title.
- **One command for a new batch**: `npm run sidecar -- --build` builds, lets you edit, and rebuilds.

![Screenshot of the full-screen sidecar editor: photo list, preview, EXIF line and fields](/docs/assets/sidecar.webp)

See the **[Sidecar Editor guide](docs/sidecar-editor.md)** for every key.

## Features

- **Automatic image processing** — resizes at configurable breakpoints, converts to WebP, generates thumbnails and `srcset` for responsive loading. Output is capped at a configurable longest side (`images.max_dimension`, default 2400px) so huge originals don't ship as huge WebPs. Powered by [sharp](https://sharp.pixelplumbing.com/).
- **EXIF extraction** — camera, lens, date, GPS coordinates pulled straight from your files. No manual data entry required.
- **Sidecar metadata** — auto-generated YAML sidecars hold titles, locations, captions and tags, edited in [the sidecar editor](#the-sidecar-editor).
- **Photo shortcodes in blog posts** — embed any photo in a blog post with `{{< photo "gallery/shot" >}}`. Renders as a styled card with metadata. Cross-references link back from photos to the posts that feature them.
- **Gallery browsing with lightbox** — [PhotoSwipe](https://photoswipe.com/)-powered full-screen viewer with keyboard and swipe navigation.
- **Theming** — ships with three themes: `editorial`, a polished magazine look with automatic dark mode; `kiezkicker`, a 90s fanzine with tape, label-maker strips and a typewriter; and `newspaper`, a classical broadsheet with picture spreads. CSS custom properties make it easy to customise or build your own.
- **Incremental builds** — processed images are cached. Only new or changed photos are re-processed on subsequent builds.
- **Watch mode** — `npm run dev` rebuilds on every file change with a local preview server.
- **Blog posts and pages** — A markdown blog with tags and RSS feed, plus simple pages for About, Contact, and anything else.
- **Plain static output** — no JavaScript frameworks, no backend required. Deploy to GitHub Pages, Netlify, Cloudflare Pages, or your own server.

## Quick Start

```bash
git clone https://github.com/jemayer/obscura.git my-portfolio
cd my-portfolio
npm install
npm run init    # scaffold example site
npm run dev     # build and preview at localhost:3000
npm run sidecar # add titles, places, captions and tags
```

Add your photos to `site/content/photos/<gallery>/`, declare galleries in `site/config/galleries.yaml`, and build. That's it!

See the **[Getting Started guide](docs/getting-started.md)** for the full walkthrough.

## Project Structure

```
my-portfolio/
├── site/                  # YOUR content (created by npm run init)
│   ├── config/            #   site.yaml, galleries.yaml
│   ├── content/
│   │   ├── photos/        #   Photo galleries (images + sidecar YAML)
│   │   ├── posts/         #   Blog posts (Markdown)
│   │   └── pages/         #   Static pages (About, Contact, etc.)
│   └── themes/            #   Custom theme overrides
├── themes/                # Built-in themes: editorial (default), kiezkicker, newspaper
├── src/                   # Obscura engine (TypeScript)
├── dist/                  # Generated site output (gitignored)
└── docs/                  # Documentation
```

Everything under `site/` is yours. Everything else is Obscura's engine — pull updates without touching your content.

## I lost my local setup

If your local Obscura project is gone but your site is still live, you can rebuild a working project straight from the deployed URL:

```bash
git clone https://github.com/jemayer/obscura.git my-portfolio
cd my-portfolio
npm install
npm run recover -- https://your-site.example
npm run build
```

`recover` reconstructs `site/config/site.yaml`, `site/config/galleries.yaml`, every photo's sidecar YAML, blog posts, and pages, and downloads the largest available image variant for each photo. It writes `recovery-report.md` next to `site/` listing anything that couldn't be fully recovered (e.g. GPS coordinates and other EXIF that isn't published).

Recovery requires the upstream site to have been built by Obscura — it identifies sites via the `<meta name="generator">` tag every Obscura theme emits. Older builds without `data-theme` / `data-version` attributes are recovered with sensible defaults (theme `editorial`, current Obscura version), with the assumptions noted in the report.

## Documentation

- **[Getting Started](docs/getting-started.md)** — install, first build, adding photos
- **[Content Model](docs/content-model.md)** — photos, galleries, posts, pages
- **[Theming](docs/theming.md)** — customising the look of your site
- **[Deployment](docs/deployment.md)** — GitHub Pages, Netlify, Cloudflare Pages, rsync
- **[CLI Reference](docs/cli.md)** — all commands and flags
- **[Sidecar Editor](docs/sidecar-editor.md)** — the terminal editor for titles, locations, captions and tags: screen, keys, previews
- **[Product Requirements](docs/product/PRD.md)** — what Obscura is for, its design principles and what it leaves out

## Contributing

Contributions are welcome! See **[CONTRIBUTING.md](CONTRIBUTING.md)** for setup, checks, and conventions.

## License

[MIT](LICENSE)

The example photos in `examples/` are not part of the MIT License: they are © Jens Comiotto-Mayer, all rights reserved. Replace them with your own before you publish. See [PHOTOS-LICENSE.md](examples/default-site/PHOTOS-LICENSE.md).
