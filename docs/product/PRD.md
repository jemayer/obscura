# Obscura — Product Requirements Document

This document says what Obscura is for, how it is meant to work, and what it leaves out. Every setting, field and command is described in the [documentation](../../README.md#documentation), which is kept up to date with the code.

## Vision

Obscura is a purpose-built static site generator for photography portfolio websites. It takes a directory of photos organised into galleries, Markdown blog posts, and simple pages, and produces a fully static website with responsive images, a lightbox viewer, and cross-referenced content.

It is not a general-purpose static site generator. Every design decision is made in service of one use case: a photographer publishing their work on the web.

## Target User

A photographer who wants a portfolio site they own and control. They are comfortable editing YAML and Markdown files and running CLI commands, but they are not necessarily a software developer. The workflow should feel closer to "organise your files, run a command, deploy" than to "write code."

## Goals

- Produce fast, fully static sites with responsive images optimised for the web
- Make the common workflow — add photos, write about them, publish — as frictionless as possible
- Automatically extract and surface photo metadata (EXIF) without manual data entry
- Support rich cross-referencing between blog posts and photos
- Ship with polished themes suitable for a professional photography portfolio
- Fail loudly on real problems (broken references, unsupported formats) and gracefully on minor ones (missing EXIF fields)

## Non-Goals

- General-purpose static site generation (no plugin system, no arbitrary content types)
- Server-side functionality (no contact forms, no search, no comments)
- Image editing or RAW processing — Obscura works with exported files only
- Internationalisation (planned as a future epic, out of scope for v1); a site can declare its `language`, but the interface texts aren't translated

## Design Principles

- **The folder is the gallery.** What a site contains should be visible with `ls`. When a feature needs new input from the user, prefer a form that lives next to the photos in `site/content/` over a new entry in `site.yaml` or `galleries.yaml`.
- **"Untitled" is a title.** New sidecars get `title: Untitled`, and many photos deliberately stay that way. Tools treat it as a real title, not as missing.
- **The user's files belong to the user.** The build never changes an existing sidecar, and one setting, `allow_config_edits`, keeps every tool out of `site/config/` ([ADR-022](../adr/ADR-022-config-edits.md)).

---

## Content Model

### Photos

Photos are the primary content type. Each photo belongs to exactly one gallery.

**Directory structure:**

```
site/content/photos/<gallery-slug>/<photo-filename>.{jpg,jpeg,png,tiff,tif,webp}
```

**Metadata** is assembled from two sources, merged at build time:

1. **EXIF data** — read automatically from the image file via ExifReader
2. **Sidecar YAML** — an optional file with the same name and a `.yaml` extension, placed alongside the image

When both sources provide a value for the same field, the sidecar wins.

**Sidecar auto-generation:** At every build, Obscura generates a sidecar file for any photo that does not yet have one. The sidecar is pre-filled with EXIF data, GPS coordinates only if `read_gps_from_files` is on, and left for the user to enrich. Existing sidecars are never overwritten.

All fields and the generated template: [Content Model](../content-model.md#photos-and-sidecar-files).

**Slugs** are derived from the filename, namespaced by gallery: `<gallery-slug>/<filename-without-extension>`, lowercased and transliterated (`Köln Dom.jpg` → `koeln-dom`, see [ADR-019](../adr/ADR-019-slugs.md)). There is no slug field in the sidecar — slugs are a system concern. Duplicate filenames across galleries are handled by the namespace. A shortcode referencing a slug that exists in multiple galleries without specifying the gallery is a hard build error.

### The `post-assets` Gallery

Photos that illustrate blog posts but do not belong to any curated gallery live in `site/content/photos/post-assets/`. This directory behaves identically to any other gallery — sidecars, EXIF reading, image processing, shortcode references (`post-assets/some-photo`), and permalink pages all work the same way. The only difference is that `post-assets` is marked `listed: false` in `site/config/galleries.yaml`, so it is unlisted (see below).

### Galleries

Galleries are declared in `site/config/galleries.yaml`. Adding a new gallery is just adding an entry: see [Gallery Configuration](../content-model.md#gallery-configuration).

`listed: false` keeps a gallery, or a single photo through its sidecar, out of the lists: the page is built and reachable by its link. Neither is private. What counts as a list for each: [Unlisted Galleries and Hidden Photos](../content-model.md#unlisted-galleries-and-hidden-photos).

### Blog Posts

Blog posts are Markdown files in `site/content/posts/` with a title, a date and optional tags and summary as YAML frontmatter: see [Blog Posts](../content-model.md#blog-posts).

**Photo shortcodes:** Blog posts can reference photos using the syntax `{{< photo "gallery-slug/photo-slug" >}}`. This renders as a styled card, described in [Photo Shortcode](../content-model.md#photo-shortcode). A post may contain any number of photo references. The relationship between posts and photos is many-to-many.

### Pages

Simple Markdown-driven pages (About, Contact, etc.) live in `site/content/pages/`, with only a title as frontmatter. The output path is derived from the filename: `site/content/pages/about.md` produces `/about/`. See [Pages](../content-model.md#pages).

---

## Pages & Routing

| Route | Description |
|---|---|
| `/` | Homepage with "Recent Shots" — latest N photos of all listed galleries, ordered by date (sidecar `date` overrides EXIF date). N is configurable via `recent_shots_count` in `site/config/site.yaml`. |
| `/photography/` | Gallery index listing all galleries with `listed: true` |
| `/photography/<gallery-slug>/` | Individual gallery page — grid of photos |
| `/photography/<gallery-slug>/<photo-slug>/` | Photo permalink page — full metadata, back-links to referencing blog posts |
| `/tags/`, `/tags/<tag>/` | All photo tags, and the photos with one tag |
| `/locations/`, `/locations/<location>/` | All locations, and the photos taken at one |
| `/blog/` | Blog index — all posts, reverse chronological |
| `/blog/<post-slug>/` | Individual blog post |
| `/about/` | About page (from `site/content/pages/about.md`) |
| `/contact/` | Contact page (from `site/content/pages/contact.md`) |
| `/feed.xml` | RSS feed of blog posts, auto-discovered via `<link rel="alternate">` in every page's `<head>` |
| `/sitemap.xml` | Sitemap using `base_url` from `site/config/site.yaml`, without unlisted galleries' pages and hidden photos |
| `/404.html` | Custom 404 page, themed, with links to homepage and gallery index |

---

## Image Pipeline

**Supported input formats:** JPEG, PNG, TIFF, WebP. Any other image format (RAW, HEIC, Photoshop, etc.) is a hard build error with a clear message instructing the user to export to a supported format first. Files that aren't images, videos included, are ignored.

**Processing** is handled by sharp. At build time, Obscura:

1. Reads EXIF data from the original file
2. Scales the source down so its longest side fits a maximum, never enlarging
3. Generates resized variants at configurable widths
4. Converts all variants to WebP at configurable quality
5. Generates thumbnails for gallery grids
6. Produces `srcset` attributes for responsive `<img>` tags

Settings, defaults and the exact rules: [Image Sizing](../configuration.md#image-sizing).

**Output:** Processed images go to `dist/assets/images/`. Originals are never served or copied to `dist/`.

**Version control:** Original image files are gitignored (too large for git). Sidecar YAML files are not ignored and can be committed at the user's discretion.

---

## Gallery Browsing & Lightbox

Clicking a photo in a gallery grid opens a **PhotoSwipe** lightbox — full-screen, keyboard and swipe navigation, with photo metadata visible. The lightbox includes a "View details" link that navigates to the photo's permalink page.

---

## Theming

Themes are based on CSS custom properties and a theme manifest file. Built-in themes live in `themes/<theme-name>/`; custom themes go in `site/themes/<theme-name>/` (checked first).

Obscura ships with four themes, described in [Theming](../theming.md#built-in-themes):

- **`editorial`** (default) — light background, strong typography, inspired by Foam magazine and LensCulture
- **`kiezkicker`** — a photocopied 90s fanzine
- **`newspaper`** — a printed newspaper
- **`boutique`** — a poster: very large type, uncropped photos

Every theme has to work on phones, from 320px up.

The active theme is set in `site/config/site.yaml`.

---

## Error Handling

| Condition | Behaviour |
|---|---|
| `{{< photo >}}` shortcode references a non-existent photo, in a post, a page, the homepage text or a gallery's `index.md` | **Hard error** — build fails |
| Ambiguous shortcode slug (matches photos in multiple galleries) | **Hard error** — build fails |
| Unsupported image file format in a gallery directory | **Hard error** — build fails with a message to export to a supported format |
| A sidecar that can't be read, for example because of a YAML error | **Hard error** — build fails and names every such file |
| Two photos in a gallery whose file names give the same slug (`a.jpg` and `A.png`) | **Hard error** — build fails and names both |
| A photo that can't be processed, for example because the file is damaged | **Hard error** — build fails and names the photo |
| A post without `title` or a valid `date`, a page without `title`, or a YAML error in either | **Hard error** — build fails and names the file |
| A `page:` link in `navigation` to a page that doesn't exist | **Hard error** — build fails and lists the pages there are |
| `site.yaml` or `galleries.yaml` is missing or has a YAML error | **Hard error** — build fails |
| `theme` names a theme that doesn't exist, or one without a readable `manifest.yaml` | **Hard error** — build fails |
| `language` is not a language tag, or names no known language | **Hard error** — build fails |
| `images.max_dimension` is not a positive whole number, or a display fields setting mixes fields to show (`date`) with fields to leave out (`-license`) | **Hard error** — build fails |
| An error in a theme's template | **Hard error** — build fails; `dist/` can be left incomplete |
| A sidecar without a photo of the same name | **Warning** — build succeeds |
| A sidecar value of the wrong kind, such as `tags` that aren't a list or `focal_length: wide`, or a date that isn't one | **Warning** — build succeeds without it; EXIF or the default applies |
| A gallery folder without an entry in `galleries.yaml`, or the other way round | **Warning** — build succeeds |
| A post's or page's file name with spaces, umlauts or the like, which goes into the URL as it is | **Warning** — build succeeds and suggests a better name |
| A page named like a section (`photography.md`, `blog.md`, `tags.md`, `locations.md`), which has the same address as its overview | **Warning** — build succeeds |
| A setting in `site.yaml` without effect: a misspelled name, an unknown value, an incomplete menu entry or social link, a menu link to neither a section nor a page | **Warning** — build succeeds; the default applies, or the entry is left out |
| A field in `galleries.yaml` that doesn't exist, or an unknown `layout` | **Warning** — build succeeds; the field has no effect, the default layout applies |
| A name in `hero_image` fits no photo, or several | **Warning** — build succeeds; Obscura picks the photo |
| `hero_image` lists more than two photos, or the same one twice | **Warning** — build succeeds; the extra ones have no effect |
| `listed`, `allow_config_edits` or `read_gps_from_files` is neither `true` nor `false` | **Warning** — build succeeds; `listed` counts as `true`, the other two as `false` |
| `images.max_dimension` is smaller than the smallest breakpoint | **Warning** — build succeeds; photos get a single size |
| A photo smaller than the smallest breakpoint | **Warning** when the photo is processed — build succeeds; it is served at its own size |
| Two spellings of a tag or location that share a URL | **Warning** — build succeeds; they share a page |
| A photo slug from an older version, in a shortcode or `hero_image` | **Warning** — build succeeds; the slug still works for now |
| Missing or corrupt EXIF data | **Warning** — build succeeds. The build sums the affected photos up; `--with-warnings` and `npm run validate` list each file and what it lacks |

What the messages look like: [CLI Reference](../cli.md#npm-run-build). How new code should decide between the two: [Error Policy](../../CONTRIBUTING.md#error-policy).

---

## Configuration

### `site/config/site.yaml`

The site's address, title, theme, image sizes and everything else that isn't content. Only a few lines are needed; the rest has defaults. All settings: [Configuration](../configuration.md). The [example site's file](../../examples/default-site/site/config/site.yaml) explains each one in place.

### `site/config/galleries.yaml`

Declares all galleries with their metadata and listing visibility.

---

## Tech Stack

| Concern | Choice |
|---|---|
| Runtime | Node.js 22 or later |
| Language | TypeScript (strict mode — no `any`) |
| Package manager | npm |
| Templating | Nunjucks |
| Image processing | [sharp](https://sharp.pixelplumbing.com/) |
| EXIF reading | [ExifReader](https://github.com/mattiasw/ExifReader) |
| Markdown | unified / remark |
| Lightbox | [PhotoSwipe](https://photoswipe.com/) |
| Terminal interface | Ink |
| Testing | Vitest |

---

## Developer Workflow

Everything is an npm script: build, watch mode with rebuild on changes, sidecar editor, validation without building, recovery of a lost project from the published site, tests. All commands and options: [CLI Reference](../cli.md).

---

## Testing Strategy

Test coverage is mandatory. A feature is not done until its tests pass. How to write them: [Tests](../../CONTRIBUTING.md#tests).

**Unit tests** cover:

- EXIF reading and fallback behaviour
- Sidecar YAML merging (EXIF + sidecar, sidecar wins on conflict)
- Slug generation and gallery namespacing
- Markdown rendering
- Shortcode parsing and resolution
- Cross-reference graph building (photo-to-post back-links)

**Integration tests** cover:

- Full build pipeline output: correct files at correct paths
- Image variants exist at all applicable breakpoints, and no variant exceeds `max_dimension` on its longest side
- Back-links resolve correctly on photo permalink pages
- RSS feed and sitemap contain correct entries

---

## Known Future Epics (Out of Scope for v1)

- **Internationalisation (i18n)** — UI strings, per-post language, paired translations
- **Reverse geocoding** — auto-populating `location` from GPS coordinates via Nominatim
- **CI/CD pipeline** — automated build and deploy to GitHub Pages on push
