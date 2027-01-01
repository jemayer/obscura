# Content Model Reference

What goes into `site/content/` and `site/config/galleries.yaml`: [photos](#photos-and-sidecar-files), [galleries](#gallery-configuration), [blog posts](#blog-posts) and [pages](#pages). Settings for the whole site are in [Configuration](configuration.md).

## Photos and Sidecar Files

Each photo in a gallery can have a companion YAML sidecar file with the same name (e.g., `sunset.jpg` → `sunset.yaml`).

### Sidecar Fields

| Field           | Type     | Description                                          |
|----------------|----------|------------------------------------------------------|
| `title`         | string   | Display title for the photo                          |
| `date`          | date     | Date the photo was taken (overrides EXIF)            |
| `camera`        | string   | Camera used (overrides EXIF)                         |
| `lens`          | string   | Lens used (overrides EXIF)                           |
| `focal_length`  | number   | Focal length in mm, `50` or `50mm` (overrides EXIF)  |
| `iso`           | number   | ISO sensitivity, `200` or `ISO 200` (overrides EXIF) |
| `aperture`      | number   | Aperture f-number, `2.8` or `f/2.8` (overrides EXIF) |
| `shutter_speed` | string   | Shutter speed in seconds, `1/250`, `0.8`, `2` or `2s` (overrides EXIF) |
| `location`      | string   | Where the photo was taken                            |
| `caption`       | string   | Description or story behind the photo                |
| `gps_lat`       | number   | GPS latitude ([from the photo only if you ask for it](#location-data-gps)) |
| `gps_lon`       | number   | GPS longitude (likewise)                             |
| `tags`          | string[] | Tags for categorisation, as a [list](#text-numbers-and-tags) |
| `photographer`  | string   | Photographer name (overrides EXIF Artist and site default) |
| `license`       | string   | License for this photo (overrides site-wide default) |
| `listed`        | boolean  | `false` hides the photo from every list; its page is still built. See [Unlisted galleries and hidden photos](#unlisted-galleries-and-hidden-photos) |

Sidecar values always win over EXIF data when both are present. Empty sidecar fields, or fields with only spaces, do not override EXIF values.

A sidecar that can't be read, for example because of a YAML error, stops the build: without it, a photo hidden with `listed: false` would show up on the site. The message names every such file. An empty sidecar is fine.

#### Camera and lens names

Some cameras write their maker's company name into EXIF, so the camera reads "LEICA CAMERA AG LEICA Q2" or "RICOH IMAGING COMPANY, LTD. RICOH GR III". Obscura shows the brand once: "LEICA Q2", "RICOH GR III". Lens focal lengths written as "58.0 mm" show as "58 mm". This happens only when names are shown, on the site and in the sidecar editor: sidecars keep the camera's own text, whichever version of Obscura generated them. Any other name is shown exactly as written, so to rename a camera or lens, write it in the sidecar.

#### Text, numbers and tags

- **Names and texts show as you typed them**, without quotes too: `title: 007` shows as "007", the tag `1.10` as "1.10". This goes for title, caption, location, photographer, camera, license and tags.
- **Lens and shutter speed:** a plain number is a measurement, so `lens: 50.0` shows as "50".
- **Focal length, aperture and exposures of a second or more** show with at most two decimals: `8.23423451` as "8.23mm". The sidecar keeps the number you wrote.
- **Exposures below one second** are filled in from the photo as a fraction (`1/250`, `1/2`), or in seconds if no fraction fits: `0.8`. Obscura 0.6.1 and older wrote the nearest fraction instead, `1/1` for 0.8 s, `1/2` for 0.6 s and `1/3` for 0.4 s. Existing sidecars keep that value; correct it there if it is wrong.
- **Values the camera didn't know** stay empty: some write `0`, for example as the aperture of a manual lens. Obscura 0.6.1 and older copied them, as `0`, `.nan`, `.inf` or `1/Infinity`. The last three count as empty. `0` as focal length, aperture or ISO isn't shown and overrides EXIF, so you can use it to hide a wrong value.
- **Units are optional:** `50` and `50mm`, `2.8` and `f/2.8`, `200` and `ISO 200`, `1/250` and `1/250s` mean the same. Focal length, aperture and shutter speed may have a decimal comma (`f/2,8`).
- **Tags are a list**, one per line or in brackets:

  ```yaml
  tags:
    - street
    - "Berlin: Mitte"   # with a colon: in double quotes
  ```

- **A value that can't be read**, such as `tags: street, berlin` (not a list), `focal_length: wide` or `date: last summer`, makes the build and `npm run validate` warn. The build carries on without it: a tag is left out, and for other fields the photo's EXIF value or the default applies.

#### Image descriptions

Screen readers read out a photo's title as its description. For a photo called "Untitled" they also get its place and date: "Untitled. New York City, USA, 23 August 2026." So filling in `location` helps, even without a title. Without any title, place and date stand alone, and only if both are missing too, it is the file name. What the site shows as the title doesn't change.

#### Notes to yourself

A line that starts with `#` is a comment: it never shows on the site or in the sidecar editor. Better do without comments in sidecars, and if you need one, put it at the top of the file, above the first field. There the editor always keeps it; a comment next to a field or between tags can be lost when you change that field.

#### Dates

Write dates as `YYYY-MM-DD` (optionally with a time, `YYYY-MM-DD HH:MM`). Obscura shows a date exactly as written, no matter which timezone the site is built in: `2024-06-15` is always "15 June 2024". A timezone suffix such as `-05:00` is ignored; the written day wins. The same applies to dates read from EXIF: a photo taken at 23:30 keeps that day. For a date it can't read, such as `last summer` or `2024-02-30`, Obscura warns and uses the EXIF date.

Sidecars generated by earlier versions of Obscura (0.2.1 and older) may contain a date that is off by one day if the site was built far from UTC. Obscura can't detect this, so check the dates of older sidecars, or clear the `date` field to have it re-read from EXIF on the next build.

### Auto-Generated Sidecars

When you run `npm run build`, Obscura creates sidecar files for any photo that doesn't have one yet. Existing sidecars are never overwritten. A new one is pre-filled from EXIF; what the file doesn't contain stays empty:

```yaml
# Auto-generated by Obscura — feel free to edit
title: Untitled
date:             # from EXIF, like all fields down to shutter_speed
camera:
lens:
focal_length:
iso:
aperture:
shutter_speed:
gps_lat:          # only with read_gps_from_files in site.yaml
gps_lon:
location: ""
caption: ""
photographer:     # from the EXIF Artist tag
tags: []
```

You only need to add meaningful titles, locations, captions and tags.

Use `npm run sidecar` to fill in missing fields interactively with terminal image previews, or edit the YAML files by hand. See the [Sidecar Editor guide](./sidecar-editor.md) for details.

#### Renaming or deleting a photo

A sidecar belongs to its photo by name, so rename or delete both together. If you rename only the photo, the build treats it as a new one and generates a sidecar without your texts; the title, caption and tags you wrote stay behind in the old file and are not on the site. The build and `npm run validate` warn about such files and carry on:

```
⚠ 1 sidecar in site/content/photos/usa/ has no photo of the same name:
  - brooklyn-bridge.yaml
  Photo renamed? Rename its old sidecar to match, replacing a newly generated one. Photo deleted? Delete the sidecar too.
```

If a gallery has sidecars but no photos at all, as in a fresh clone, the warning only says how many there are.

### Gallery Content (Optional)

You can add a markdown file to include formatted text on gallery pages. No frontmatter is needed — titles and metadata come from `galleries.yaml`.

- **`site/content/photos/index.md`** — displayed on the gallery index page (`/photography/`), below the heading and above the gallery cards.
- **`site/content/photos/<gallery>/index.md`** — displayed on an individual gallery page, above the photo grid. It takes the place of the gallery's `description` there.

```
site/content/photos/street/
├── index.md              ← optional gallery content
├── morning-light.jpg
├── morning-light.yaml
└── ...
```

This is useful for longer introductions, photographer's notes, or contextual information that doesn't fit in the plain-text `description` field.

### Photo Order

Photos are shown newest first: in galleries, on tag and location pages, and in the homepage's recent shots. The first photo of a gallery is also its cover on the gallery overview.

- The `date` in the sidecar counts; if it is empty, the EXIF date does. Photos without either come last.
- Generated sidecars hold only the day, so photos from the same day are in file name order. To order them yourself, add a time: `date: 2024-06-15 18:30`.
- There is no setting for another order. To move a photo, change its `date`; the new date is also the one shown on the site.

Galleries appear in the order of `galleries.yaml`.

### Location Data (GPS)

Obscura reads GPS coordinates from your photos only if you switch on [`read_gps_from_files`](configuration.md#gps-coordinates) in `site.yaml`. New sidecars then get them as `gps_lat` and `gps_lon`; existing ones don't change. You can also write them in yourself. The site doesn't give them away: no built-in theme shows them (a custom theme could), and the generated images carry no EXIF data at all.

The sidecars themselves are plain text, though. If you commit `site/` to a public repository, anyone can read where each photo was taken, your home included. To prevent that, leave the setting off, or delete the values from the sidecar before you commit; the build doesn't add them back.

### Supported Image Formats

JPEG (`.jpg`, `.jpeg`), PNG (`.png`), TIFF (`.tif`, `.tiff`), WebP (`.webp`). Camera data (EXIF) is read from all of them.

Other image formats in a gallery folder cause a build error with a hint to export: HEIC/HEIF, AVIF, GIF, Photoshop files and camera RAW files (`.dng`, `.cr2`, `.nef`, `.arw`, …). Everything else is ignored: videos, the sidecars and `index.md`, hidden files like `.DS_Store`, and files your system or editor leaves behind, like `Thumbs.db`, `desktop.ini` or Lightroom's `.xmp` files.

**Upright photos straight from a phone or camera** may come out sideways. Such files often store the picture lying on its side, with a note to turn it (the EXIF orientation), which Obscura doesn't read yet. Exports from Lightroom, Capture One or darktable are normally turned already. If a photo lies on its side, export it again from your photo editor.

## Gallery Configuration

Defined in `site/config/galleries.yaml`:

```yaml
galleries:
  - slug: street
    title: "Street Photography"
    description: "Moments from the city"  # optional
    listed: true                          # show on gallery index
    layout: masonry                       # optional

  - slug: post-assets
    title: "Post Assets"
    listed: false                         # not on the gallery index; page still built
```

- **title**, **description**: put them in double quotes. Without them, a colon stops the build and a `#` cuts off the rest of the line.
- **slug**: URL-safe identifier, must match the folder name under `site/content/photos/`
- **listed**: `false` takes the gallery off the gallery overview; its page is still built, and its photos still appear on tag and location pages. See [Unlisted galleries and hidden photos](#unlisted-galleries-and-hidden-photos), also for hiding single photos.
- **layout**: `grid` or `masonry`; overrides the site-wide [`gallery_default_layout`](configuration.md#gallery-layout). Optional.

A gallery needs both: a folder under `site/content/photos/` and an entry here. When they don't line up, the build warns and carries on: for a folder with photos but no entry (it isn't built), for a folder and a slug that differ only in case (fine on macOS and Windows, an empty gallery on Linux), and for an entry without a folder.

The build and `npm run validate` also warn about a field that doesn't exist (`listd`), which has no effect, and about an unknown `layout`, which falls back to `gallery_default_layout`.

## Unlisted Galleries and Hidden Photos

`listed: false` takes a gallery or a photo out of the site's lists. Its page is still built, and anyone with the link can open it. What disappears depends on where you write it:

- **In `galleries.yaml`, it unlists the gallery.** The gallery is gone from the gallery overview and the homepage, and its photos from the homepage's recent shots. Otherwise its photos stay ordinary photos: they still appear on tag and location pages.
- **In a photo's sidecar, it hides that one photo**, from its own gallery and from every other list. The gallery itself stays as it is.

| Where | Unlisted gallery | Photos in an unlisted gallery | Hidden photo |
|---|---|---|---|
| Its own page | Built | Built | Built |
| Gallery overview (`/photography/`) | **Not shown** | – | **Not the cover, not counted** |
| Gallery page | – | Shown | **Not shown** |
| Homepage: recent shots | – | **Not shown** | **Not shown** |
| Tag and location pages | – | Shown | **Not shown** |
| `sitemap.xml` | **Not included** | Included | **Not included** |
| Photo shortcodes and `hero_image` | – | Work | Work |

To keep a photo of an unlisted gallery off the tag and location pages too, hide the photo as well.

Hiding a photo:

```yaml
# site/content/photos/street/dsc01234.yaml
title: "For the Hamburg post only"
listed: false
```

Typical uses:

- **Photos only for posts:** put them in an unlisted gallery, like the starter site's `post-assets`.
- **One photo for a post that shouldn't show in its gallery:** leave it where it is and give it `listed: false`.

Things to know:

- **Neither is private.** The pages are public, and anyone with the link can open them; search engines can find them through a post that links to them. Anything that must not be public doesn't belong on the site.
- **Only `false` hides**, for galleries and photos alike. Leaving the field out or `listed: true` means listed. Any other value, such as an empty `listed:`, `"false"` in quotes, `no` or `0`, makes the build and `npm run validate` warn (for a gallery, the sidecar editor too), and the gallery or photo stays listed.
- **An unlisted gallery's page** has no previous or next gallery, and its photos' pages link neither to it nor to each other.
- **A hidden photo isn't counted** in a position such as Newspaper's "Picture 3 of 12". The links to the previous and next photo skip it, and its own page has none.
- **A tag or location that only hidden photos have** gets no page. The photo page shows it without a link.
- **A gallery whose photos are all hidden** shows an empty gallery page and "0 photos" on the overview.
- **Recovery** brings back unlisted galleries, but only some hidden photos: see [`npm run recover`](cli.md#npm-run-recover----url-target-dir).
- New sidecars don't get the field. Add it by hand, or use the [sidecar editor](sidecar-editor.md#hidden-photos): **h** in its photo list hides or shows a photo.
- Galleries can be unlisted by hand in `galleries.yaml`, or with **h** in the sidecar editor's [gallery question](sidecar-editor.md#choosing-galleries).

## Blog Posts

Markdown files in `site/content/posts/`. The filename without `.md` becomes the URL: `first-shoot.md` → `/blog/first-shoot/`.

<a id="file-names-of-posts-and-pages"></a>**Use only a–z, 0–9 and hyphens in the file names of posts and pages: no spaces, umlauts or accents** (`koeln`, not `Köln`). Unlike photo names, they go into the URL exactly as they are: `Mein Köln Post.md` becomes `/blog/Mein%20K%C3%B6ln%20Post/`. Such addresses are hard to read and share, and characters like `#` or `?` break them. The build and `npm run validate` warn and suggest a better name; underscores and other scripts (`東京.md`) are fine. Renaming a published post or page changes its address, so links to the old one stop working; if `navigation` has a `page:` link to it, change that too.

### Frontmatter

```yaml
---
title: My First Post
date: 2024-06-20
tags:
  - travel
  - berlin
summary: A short description for the blog index
---
```

| Field     | Type     | Required | Description                           |
|----------|----------|----------|---------------------------------------|
| `title`   | string   | yes      | Post title                            |
| `date`    | date     | yes      | Publication date, `YYYY-MM-DD` — shown as written in any timezone |
| `tags`    | string[] | no       | Tags, shown with the post. See [below](#tags-and-drafts) |
| `summary` | string   | no       | Shown on blog index and RSS feed. Without it, the feed uses the first 50 words of the post as plain text, without photos |

### Tags and Drafts

**Tags:** only photo tags get a page under `/tags/`, and it shows photos, not posts. A post's tag links there if a photo has the same tag; otherwise it is plain text.

**No drafts, no scheduling:** every `.md` file in `site/content/posts/` is published with the next build, even with a date in the future; the date only sorts the posts. Keep unfinished posts in a subfolder such as `site/content/posts/drafts/`, which the build doesn't read.

### Markdown

Posts, pages, the homepage text and a gallery's `index.md` are written in standard Markdown ([CommonMark](https://commonmark.org/help/)): headings, bold and italic, links, images, lists, quotes, code and horizontal lines.

- **Not supported:** the extensions known from GitHub, such as tables, `~~strikethrough~~`, footnotes, task lists and bare web addresses as links. Write `<https://example.com>` or `[text](https://example.com)` for a link.
- **HTML works** and is passed through unchanged, so a table can be written as `<table>`.
- **Quotes with a source:** write a dash and the name after the closing quotation mark, on the same line or a new one: `> „Color is joy.“ — Ernst Haas`. The page shows it as you typed it, but a theme can set the name apart ([how](./theming.md#quotes)). A dash that doesn't follow a quotation mark is part of the text.
- **Pictures:** only photos in galleries are published; the build doesn't copy other image files from `site/`. Put a picture for a post into a gallery, for example the unlisted `post-assets`, and use the [photo shortcode](#photo-shortcode).

### Photo Shortcode

Reference photos from any gallery inside your posts, [pages](#pages), the [homepage text](#homepage-text) and a gallery's `index.md`:

```markdown
Check out this photo from Berlin:

{{< photo "street/morning-light" >}}

Or use a bare slug (if the photo name is unique across all galleries):

{{< photo "morning-light" >}}
```

The shortcode renders as a styled photo card with the image, its title, location and camera. The photo's own page links back to every post that shows it.

**File names work too.** Instead of the slug you can write the photo's file name as it is in the folder, in any case and with or without its extension: `{{< photo "street/IMG_1234.jpg" >}}` and `{{< photo "street/img-1234" >}}` show the same photo. The same goes for `hero_image` in `site.yaml`.

**Bare slugs** work only when the photo name is unique across all galleries. If the same filename exists in multiple galleries, you must use the full `gallery/photo` form. An ambiguous or non-existent slug causes a build error that names the file, wherever the shortcode is.

**Explaining the shortcode:** in inline code or a code block, a shortcode is only text. It appears as you wrote it, and the photo doesn't have to exist.

### How Names Become URLs

Photo filenames, tags, and locations are turned into URL slugs by the same rules ([ADR-019](./adr/ADR-019-slugs.md)). File names of posts and pages are [not](#file-names-of-posts-and-pages).

| Name | Slug |
|------|------|
| `Köln Dom, 2024.jpg` | `koeln-dom-2024` |
| `Straße` | `strasse` |
| `Crème Brûlée` | `creme-brulee` |
| `Łódź` | `lodz` |
| `東京` | `東京` |
| `IMG_1234.jpg` | `img-1234` |

- Letters are lowercased. German umlauts and ß follow the German convention (`ä` → `ae`, `ö` → `oe`, `ü` → `ue`, `ß` → `ss`); other accents are dropped (`é` → `e`).
- Non-Latin scripts are kept as they are. Links to them are percent-encoded automatically, so they work in every browser.
- Spaces and underscores become hyphens; other punctuation is removed.
- A name that leaves nothing behind (e.g. only emoji) gets a short code instead, such as `6a8fe57e`.
- Generated image files are named after the photo's slug, too: `Köln Dom, 2024.jpg` becomes `koeln-dom-2024-800w.webp`.

Two photo files in the same gallery that end up with the same slug (`Köln.jpg` and `Koeln.jpg`) cause a build error. Two tags or locations that end up with the same slug (`black & white` and `black-white`) are shown on one page, and the build warns about it.

**Slugs from older versions.** Before these rules, Obscura simply deleted every character outside a–z and 0–9 (`Köln` → `kln`). Shortcodes and `hero_image` that still use such an old slug keep working for now, and the build prints a warning with the new slug to use. Tag and location pages for names with umlauts or accents have new URLs (`/tags/kln/` → `/tags/koeln/`).

## Pages

Markdown files in `site/content/pages/`. Each file becomes a top-level page (e.g., `about.md` → `/about/`). The [advice on file names](#file-names-of-posts-and-pages) for posts applies here too.

**Four names are taken by Obscura's own overviews;** the build and `npm run validate` warn about them:

- `photography.md` and `blog.md` always replace the overview of your galleries or posts. Do that only on purpose; the galleries, photos and posts keep their own pages.
- `tags.md` and `locations.md` are replaced by the overview as soon as a photo has a tag or a location.

### Frontmatter

```yaml
---
title: About
---
```

`title` is required, and the only field. The rest of the file is [Markdown](#markdown), rendered within the site layout.

### Homepage Text

`site/content/pages/index.md` is special: it isn't a page of its own. Its text appears on the homepage, as an introduction in Editorial and Kiezkicker and as a note "From the editor" in Newspaper. In Boutique, it gets its own band, with the first paragraph set large. The file is optional, and so is its frontmatter; a `title` there isn't shown.

## Site Configuration

<a id="site-configuration--social-links"></a>

Everything in `site/config/site.yaml` (title, address, language, theme, image sizes, navigation, social links, …) is described in **[Configuration](configuration.md)**, and so is [keeping tools out of your configuration](configuration.md#protecting-your-configuration).
