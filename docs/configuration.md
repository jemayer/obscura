# Configuration

All site-wide settings live in `site/config/site.yaml`. The file must exist, but every setting is optional; you will want to set at least `base_url` and `title`:

```yaml
base_url: https://example.com
title: "Jane Doe Photography"
theme: editorial
```

Put texts in double quotes. Without them, a colon stops the build and a `#` cuts off the rest of the line. The [example site's `site.yaml`](../examples/default-site/site/config/site.yaml) explains every setting in place, ready to be uncommented.

The other file in `site/config/`, `galleries.yaml`, lists your galleries: see [Gallery Configuration](content-model.md#gallery-configuration).

## All Settings

| Setting | Type | Default | What it does |
|---|---|---|---|
| `base_url` | string | `http://localhost:3000` | Public URL of the site, for absolute links, RSS and sitemap. Include the sub-folder if there is one |
| `title` | string | `My Photography` | Site title: header, hero, browser tab, footer copyright |
| `subtitle` | string | — | Tagline: below the title on the homepage hero, and after it ("Title - Subtitle") in the nav bar and browser title |
| `description` | string | — | Short description for OpenGraph and SEO meta tags; not displayed on the page |
| `language` | string | `en` | [Language](#language) of your texts, such as `en`, `de` or `de-CH` |
| `theme` | string | `editorial` | `editorial`, `kiezkicker`, `newspaper`, `boutique` or a [custom theme](theming.md#built-in-vs-custom-themes) |
| `recent_shots_count` | number | `12` | Number of photos in the homepage's "Recent Shots" |
| `hero_image` | string or list | automatic | The [homepage's main photo](#hero-image), or two |
| `license` | string | `all-rights-reserved` | Default [license](#license-and-photographer) for all photos |
| `default_photographer` | string | — | Default [photographer](#license-and-photographer) for all photos |
| `read_gps_from_files` | boolean | `false` | Whether new sidecars get the [GPS coordinates](#gps-coordinates) from the photo |
| `gallery_default_layout` | string | `masonry` | [Gallery layout](#gallery-layout): `masonry` or `grid` |
| `photo_display_fields` | string[] | all fields | [Metadata shown](#display-fields) on photo pages |
| `lightbox_display_fields` | string[] | all fields | [Metadata shown](#display-fields) in the lightbox |
| `navigation` | object[] | default menu | The [menu](#navigation) |
| `social_links` | object[] | `[]` | [Links to your profiles](#social-links) in the footer |
| `images.breakpoints` | number[] | `[400, 800, 1200, 2400]` | [Image widths](#image-sizing) to generate |
| `images.webp_quality` | number | `85` | WebP compression quality, 1–100 |
| `images.max_dimension` | number | `2400` | [Longest side](#image-sizing) of any generated image |
| `allow_config_edits` | boolean | `true` | Whether [tools may change](#protecting-your-configuration) files below `site/config/` |

**Typos don't go unnoticed.** The build, `npm run dev`, `npm run validate` and the sidecar editor warn about a setting name that doesn't exist (`recent_shot_count`), an unknown `gallery_default_layout`, a `read_gps_from_files` that isn't `true` or `false`, unknown names in the display fields, and incomplete entries in `navigation` and `social_links`. The rest of the file still applies.

## Language

`language` is the language of your texts, as a language tag such as `en`, `de` or `de-CH`. Pages declare it (`<html lang>`), so browsers hyphenate and screen readers pronounce your text correctly; the RSS feed declares it too. It doesn't translate the theme's own labels or the month names in dates.

Without the setting, each build says it falls back to `en`. A malformed tag such as `de_DE`, or a language that doesn't exist such as `xx` or `de-XX`, stops the build.

## Hero Image

`hero_image` is a photo as `gallery-slug/photo-slug` or `gallery-slug/file-name.jpg`, for example `landscapes/golden-hour`. Without it, the homepage uses the first landscape photo from the recent shots. The same happens if no photo has that name; the build and `npm run validate` then warn.

It can also be a list of two photos, the main one first:

```yaml
hero_image:
  - landscapes/golden-hour
  - street/IMG_1234.jpg
```

Themes that open the homepage with two photos show the second one beside the first; an upright one fits best beside a landscape one. The other themes show only the first. No built-in theme uses the second photo yet. If you name a single photo, it stands alone. Without the setting, such a theme gets the newest upright photo from the recent shots as the second one.

## License and Photographer

`license` is one of `all-rights-reserved`, `CC-BY-4.0`, `CC-BY-SA-4.0`, `CC-BY-NC-4.0`, `CC-BY-NC-SA-4.0`, `CC-BY-ND-4.0`, `CC-BY-NC-ND-4.0` or `CC0-1.0`, or any custom text.

`license` and `default_photographer` apply to all photos; a photo's [sidecar](content-model.md#sidecar-fields) can override both. The photographer from the EXIF Artist tag also wins over `default_photographer`.

## GPS Coordinates

Many phones and some cameras save where a photo was taken. Obscura ignores that unless you ask for it:

```yaml
read_gps_from_files: true
```

- **`true`:** when the build or the sidecar editor creates the sidecar of a new photo, it writes the coordinates into `gps_lat` and `gps_lon`. Nothing else happens with them: no built-in theme shows them.
- **Left out, or `false`:** they are not read. This is the default.
- **Anything else** (`yes`, `"true"` in quotes, an empty `read_gps_from_files:`) counts as `false`, with a warning.

Sidecars that already exist don't change, whatever the setting says. Coordinates you write into a sidecar yourself always count.

**Think before you publish your sidecars:** they are plain text, so in a public repository anyone can read where you took each photo, your home included. See [Location Data](content-model.md#location-data-gps).

## Gallery Layout

`gallery_default_layout` is `masonry` (variable-height tiles) or `grid` (uniform cells). Single galleries can override it with `layout` in [`galleries.yaml`](content-model.md#gallery-configuration). Newspaper and Boutique ignore both: Newspaper prints [picture spreads](../themes/newspaper/README.md#picture-spreads), Boutique always sets rows of equal height.

## Image Sizing

```yaml
images:
  breakpoints: [400, 800, 1200, 2400]
  webp_quality: 85
  max_dimension: 2400
```

`max_dimension` caps the **longest side** of every generated variant — width for
landscape photos, height for portraits. A 6000x4000 original is scaled to
2400x1600 before anything else happens; a 4000x6000 portrait becomes 1600x2400.
Capping the longest side rather than the width keeps orientations comparable: a
width-only cap of 2400 would let a portrait through at 2400x3600, more than
twice the pixels of the equivalent landscape.

`breakpoints` are widths, applied to the capped size. Breakpoints wider than the
capped source are skipped, and when the widest applicable breakpoint still
leaves resolution unused, one extra variant is emitted at the capped source
width. Sources are never enlarged.

| Source | Capped to | Variants generated |
|--------|-----------|--------------------|
| 6000x4000 landscape | 2400x1600 | 400w, 800w, 1200w, 2400w |
| 4000x6000 portrait | 1600x2400 | 400w, 800w, 1200w, 1600w |
| 2048x1365 landscape | unchanged | 400w, 800w, 1200w, 2048w |
| 2400x7200 panorama | 800x2400 | 400w, 800w |
| 300x200 small | unchanged | 300w |

Photos smaller than the smallest breakpoint still get one native-size variant
and render normally. The build warns that the source is low-resolution when it
processes the photo, not on later builds that take it from the cache;
`npm run build:clean` shows all these warnings again.

Lowering `max_dimension` shrinks your output and speeds up builds at the cost of
detail on HiDPI displays. Raising it above the largest breakpoint lets large
originals through at higher resolution. Changing it re-processes every photo on
the next build.

## Display Fields

You can control which metadata fields appear on photo detail pages and in the lightbox overlay:

```yaml
# Which fields to show on the photo detail page
photo_display_fields: [date, camera, lens, settings, location, tags, photographer, license]

# Which fields to show in the lightbox overlay
lightbox_display_fields: [date, camera, location, photographer, license]
```

| Field      | What it controls                                         |
|-----------|----------------------------------------------------------|
| `date`     | Capture date                                             |
| `camera`   | Camera model                                             |
| `lens`     | Lens model                                               |
| `settings` | Focal length, aperture, ISO, shutter speed               |
| `location` | Location name                                            |
| `tags`     | Tag list (photo detail page only)                        |
| `photographer` | Photographer name                                    |
| `license`  | License badge                                            |

The shorthand `exif` expands to `date`, `camera`, `lens`, and `settings` — useful if you want all EXIF fields without listing them individually.

Both settings show everything when omitted, and also when the list is empty (`[]`).

### Exclusion syntax

Instead of listing every field you *do* want, you can exclude specific fields by prefixing them with `-`:

```yaml
# Show everything except photographer
lightbox_display_fields: [-photographer]
```

You cannot mix inclusions and exclusions in the same list.

## Navigation

Customise the site navigation menu. When omitted, the default menu is used (Photography, Tags, Locations, Blog, About, Contact).

```yaml
navigation:
  - label: Photography
    url: photography
  - label: Tags
    url: tags
  - label: About
    url: page:about
```

Each item has a `label` (display text) and a `url` (link target):

| URL format | Example | Description |
|-----------|---------|-------------|
| Built-in keyword | `photography`, `tags`, `locations`, `blog` | Links to the corresponding section |
| Page reference | `page:about` | Links to a page in `site/content/pages/`. Build fails if the page doesn't exist |
| Literal path | `/custom/page/` | Used as-is (with `base_path` prepended) |
| External URL | `https://prints.example.com` | Opens in a new tab |
| Mail or phone | `mailto:me@example.com`, `tel:+49401234` | Used as-is |

Every entry needs both; without one, it is left out and the build warns. It also warns about a single word that is neither a keyword nor the name of a page, such as `photografy`, because that link leads nowhere.

Active-link highlighting works automatically for built-in keywords, page references, and simple `/<slug>/` literal paths.

### Examples

Minimal portfolio (no blog, no tags):

```yaml
navigation:
  - label: Portfolio
    url: photography
  - label: About
    url: page:about
```

With an external link:

```yaml
navigation:
  - label: Photos
    url: photography
  - label: Prints
    url: https://prints.example.com
  - label: About
    url: page:about
```

An empty list (`navigation: []`) removes the menu entirely.

## Social Links

Add social media links with `social_links`. They are displayed as monochromatic icons in the site footer, adapting to light and dark mode automatically.

```yaml
social_links:
  - platform: bluesky
    url: https://bsky.app/profile/yourhandle
  - platform: mastodon
    url: https://mastodon.social/@yourhandle
  - platform: flickr
    url: https://www.flickr.com/photos/yourhandle
  - platform: instagram
    url: https://www.instagram.com/yourhandle
  - platform: 500px
    url: https://500px.com/p/yourhandle
  - platform: pixelfed
    url: https://pixelfed.social/yourhandle
  - platform: github
    url: https://github.com/yourhandle
  - platform: glass
    url: https://glass.photo/yourhandle
  - platform: obscura
    url: https://obscura.md
```

Supported platforms: `500px`, `bluesky`, `flickr`, `github`, `glass`, `instagram`, `mastodon`, `obscura`, `pixelfed`. Entries with another platform or without a URL are left out, and the build warns.

Links to your own profiles are marked `rel="me"`, so Mastodon and others can verify them. `obscura` is different: it links to Obscura itself, as a "made with Obscura" credit with the Obscura mark: screen readers announce it as "Made with Obscura", and it is not marked `rel="me"`.

## Protecting Your Configuration

Some tools can change your configuration for you: so far, the [sidecar editor](sidecar-editor.md#choosing-galleries) unlists and lists galleries in `galleries.yaml`. One setting in `site.yaml` decides whether any tool may do that:

```yaml
allow_config_edits: false
```

- **Left out, or `true`:** tools may change `site/config/`. This is the default.
- **`false`:** they may not.
- **Anything else** (`no`, `"false"` in quotes, `0`, an empty `allow_config_edits:`): they may not, and the build, `npm run dev`, `npm run validate` and the sidecar editor warn. Unlike with `listed`, an unreadable value means no: a typo in a setting meant to protect your files should never let a tool write them.

What that means in practice:

- **It covers everything below `site/config/`:** `site.yaml`, `galleries.yaml`, the backups (below), and anything Obscura may keep there in future. Every tool that changes something there respects it, now and in later versions.
- **Exceptions:** `npm run init`, `npm run migrate` and `npm run recover` only create a configuration where there is none yet, so the setting doesn't exist for them.
- **What tools change keeps your text:** comments, order and other settings stay as they are.
- **Backups:** before a tool first changes a file in a session, it copies it to `site/config/.backups/`, e.g. `galleries-20261228-163012.yaml` (date and time). The 7 newest backups of each file are kept, older ones deleted; nothing else in that folder is touched. To restore one, copy it back over the file. If your site is in git, you may want to add `site/config/.backups/` to your `.gitignore`.
