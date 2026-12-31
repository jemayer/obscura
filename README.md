# Obscura

**A static site generator built for photographers only.** *Less webpack, more f-stop.*

Put your photos into folders, run one command, and get a fast portfolio site with galleries, a lightbox and a blog. It's plain files: host them anywhere, and keep them for good.

| [![The Editorial theme: a light header with the title and menu, and a photo of the New York skyline across the full width with the site title set over it](docs/assets/editorial-01.jpg)](https://obscura.md/demo/editorial/) | [![The Kiezkicker theme: a zine cover with a ransom-note title, a big masthead and the hero photo with a NEU! sticker](docs/assets/kiezkicker-01.jpg)](https://obscura.md/demo/kiezkicker/) |
|---|---|
| [![The Newspaper theme: a front page with a masthead, the hero photo as the lead story with headline and standfirst, and the galleries in a side column](docs/assets/newspaper-01.jpg)](https://obscura.md/demo/newspaper/) | [![The Boutique theme: a landscape photo and an upright one side by side across the whole width, uncropped, and below them on black the site title in heavy, narrow type and a yellow button](docs/assets/boutique-01.jpg)](https://obscura.md/demo/boutique/) |

One site, four built-in themes, each with a light and a dark mode. **Click a screenshot to open its live demo** on obscura.md: [Editorial](https://obscura.md/demo/editorial/), quiet and magazine-like · [Kiezkicker](https://obscura.md/demo/kiezkicker/), a 90s fanzine · [Newspaper](https://obscura.md/demo/newspaper/), a classical broadsheet · [Boutique](https://obscura.md/demo/boutique/), a poster in very large type. Switching is one line in your config.

More about the project: [obscura.md](https://obscura.md). A real site built with it: [coma.photography](https://coma.photography).

## Quick Start

You need [Node.js](https://nodejs.org/) 22 or later, [Git](https://git-scm.com/) and a terminal.

```bash
git clone https://github.com/jemayer/obscura.git my-portfolio
cd my-portfolio
npm install
npm run init    # create your site, with example photos and posts
npm run dev     # build it and preview it at http://localhost:3000
```

Then make it yours: put your photos into `site/content/photos/<gallery>/` and add the gallery to `site/config/galleries.yaml`. The **[Getting Started guide](docs/getting-started.md)** walks you through it, up to the finished site.

Everything below `site/` is yours. Updating Obscura doesn't touch it.

## Why Obscura?

Most static site generators are built for developers, and you have to talk them into showing photos. Obscura does one thing: **publishing your photography on the web.** There are no plugins to choose and no templates to write before the first photo is online.

- **Your folders are your galleries.** Your texts are plain Markdown and YAML files. No database, no account, no lock-in.
- **Your camera's data, already filled in.** Date, camera, lens and exposure are read from your files; you can correct everything.
- **Sharp on every screen, fast on every connection.** Each photo is prepared in several sizes, and visitors only load the one they need. Your originals are never published.
- **Photos and stories belong together.** Put any photo into a blog post with one line; the photo's page links back to the post.
- **Browse by place and topic.** Every tag and location of your photos gets its own page, across all galleries.
- **Quick to work with.** Only new and changed photos are processed again, and the preview rebuilds as you edit.

**Under the hood:** [TypeScript](https://github.com/microsoft/TypeScript) on [Node.js](https://github.com/nodejs/node). [sharp](https://github.com/lovell/sharp) turns your photos into WebP images in [several widths](docs/configuration.md#image-sizing), [PhotoSwipe](https://github.com/dimsemenov/PhotoSwipe) is the full-screen viewer with keyboard and swipe navigation, and [Ink](https://github.com/vadimdemedes/ink) draws the sidecar editor in your terminal. The finished site is static HTML and CSS with a little JavaScript: no framework, no backend.

## The Sidecar Editor

Your camera knows the shutter speed. It doesn't know where you were, what happened, or what the photo means. `npm run sidecar` is where you add that: a full-screen terminal editor that shows each photo next to its title, location, caption and tags.

![The full-screen sidecar editor: photo list, preview, EXIF line and fields](docs/assets/sidecar.webp)

It saves as you go, with undo, suggests the locations and tags you already use, and finds the photos that still miss something. Real photo previews work in Ghostty, Kitty, iTerm2 and WezTerm; other terminals show coloured blocks. The **[Sidecar Editor guide](docs/sidecar-editor.md)** explains every key.

## Lost Your Local Files?

If your site is still online, clone and install Obscura as above, skip `init`, and run `npm run recover -- https://your-site.example`. It rebuilds an editable project from the live site: galleries, texts, photo details, and the largest published version of each photo. [How recovery works, and what it can't bring back](docs/cli.md#npm-run-recover----url-target-dir).

## Documentation

- **[Getting Started](docs/getting-started.md)** — install, first build, your own photos
- **[Content Model](docs/content-model.md)** — photos, sidecar files, galleries, posts and pages
- **[Configuration](docs/configuration.md)** — all settings in `site.yaml`
- **[Sidecar Editor](docs/sidecar-editor.md)** — titles, locations, captions and tags in the terminal
- **[Theming](docs/theming.md)** — the built-in themes, changing them, writing your own
- **[Deployment](docs/deployment.md)** — your own server, GitHub Pages, Netlify, Cloudflare Pages
- **[Updating](docs/updating.md)** — new versions, and working in a fork
- **[CLI Reference](docs/cli.md)** — all commands and flags
- **[Product Requirements](docs/product/PRD.md)** — what Obscura is for, and what it deliberately leaves out
- **[Changelog](CHANGELOG.md)** — what's new, and what to do when you update

## Show Us Your Site

Built something with Obscura? Show us! We're really curious what people do with it: [open an issue](https://github.com/jemayer/obscura/issues/new?title=My%20site%3A%20) with a link, and tell us a bit about it if you like.

## Contributing

Questions, bugs and ideas are welcome in the [issues](https://github.com/jemayer/obscura/issues), and so are pull requests: see **[CONTRIBUTING.md](CONTRIBUTING.md)**.

## License

[MIT](LICENSE)

The example photos in `examples/` and the photos in the screenshots are not part of the MIT License: they are © Jens Comiotto-Mayer, all rights reserved. Replace the example photos with your own before you publish. See [PHOTOS-LICENSE.md](examples/default-site/PHOTOS-LICENSE.md).
