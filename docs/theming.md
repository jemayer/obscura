# Theming Guide

## Built-in vs. Custom Themes

Obscura has two theme locations:

- **`themes/`** — built-in themes shipped with Obscura (updated by upstream)
- **`site/themes/`** — your custom themes (never touched by upstream)

When you set `theme: foo` in `site/config/site.yaml`, Obscura checks `site/themes/foo/` first, then falls back to `themes/foo/`. This means you can override a built-in theme by copying it to `site/themes/` and modifying it there — no merge conflicts on upstream updates.

Only the active theme's `templates/` folder is searched: a theme must bring every template it needs, and themes never inherit from each other.

## Built-in Themes

Obscura ships with two themes. Switch between them with one line in `site/config/site.yaml`.

### Editorial (default)

```yaml
theme: editorial
```

![The Editorial homepage: a light header with the title and menu, and the hero photo across the full width with the site title and subtitle set over it](assets/editorial-01.jpg)

A clean, magazine-inspired theme with automatic dark mode. See [Customising the Editorial Theme](#customising-the-editorial-theme) below.

### Kiezkicker

```yaml
theme: kiezkicker
```

![The Kiezkicker homepage: a zine cover with a ransom-note title, a big masthead and the hero photo with a NEU! sticker](assets/kiezkicker-01.jpg)

A 90s fanzine from the Kiez: photocopied paper, tape, label-maker strips and a typewriter. English with German accents.

- **One magazine sheet:** on wide screens (from about 1170px) the whole page is a 1100px magazine lying on a desk, with a shadow; galleries keep at most three columns. On narrower screens and phones the sheet simply fills the window, without shadow.
- **Ransom-note title** in the header, cut out letter by letter. The header shows the title alone, without the subtitle; the homepage shows the subtitle under the masthead, and the browser tab title carries it. On phones the menu opens as a ransom note on frosted paper (the page shows through, blurred): every link is a word cut out of a magazine, the current page in red, and the ✕ to close it is one more cut-out under the links. The ⚽ for Flutlicht sits right of the burger, so it is one tap away.
- **Homepage as a zine cover:** the title as a big masthead, the issue ("12/26 · Ausgabe Dezember 2026" from the build month; below 40em, where it wraps under the title, just "Ausgabe Dezember 2026"), the subtitle and "gegen Spende · DM 2,–" under the rule, the hero photo with cut-out headlines and a "NEU!" sticker, and a contents teaser listing the first three galleries. The intro and recent shots follow.
- **Thumbnails pasted in** with tape, captioned in label-maker tape (title, place and year). The big photo on the detail page and in the lightbox is taped up too.
- **Photos in posts and pages as taped prints:** photo shortcodes and plain Markdown images get a thin bright print edge, in Flutlicht too, with a soft shadow and two strips of torn tape across the top corners, the caption typed beneath. Upright photos become narrower prints, capped in height so they fit the screen. Inside the edge lies a frosted sheet (the page behind it blurred, tinted with the mode's paper): transparent parts of a picture show that sheet, so they never turn into a bright block in Flutlicht.
- **Gallery index as a table of contents** ("Inhalt") with leader dots. Below 40em each gallery gets a row of its own, with its cover above the line as wide as the column (on a phone held sideways, no taller than 70% of the screen, centred).
- **Photo page:** the metadata typed on an index card ("Karteikarte · Foto") with a date stamp; tags are die-cut stickers stuck onto the card.
- **Blog as the contents page of an issue:** the newest post is the lead story, with the first photo embedded in it pasted on with tape; the older posts follow as a numbered contents list ("In this issue"), counted from the oldest post so every post keeps its number. Section headings in posts and pages are quieter than the title: h2 is a strip of label-maker tape, h3 a typewritten line with a red arrow.
- **On phones** (below 48em) the zine gets quieter: photo grids become two-column contact sheets edge to edge, edged like 35mm film (sprocket holes, edge print and a number on every frame), the cover photo runs full width with a centred typed caption (without the "NEU!" sticker and the cover price), and the photo page shows the photo and a plain list of its data. In the lightbox the caption is just the photo's title and the link to its photo page, which has all the data (on wider screens `lightbox_display_fields` decides as before).
- **Tag and location indexes as sticker walls**, sized by photo count; the 404 page says "ABSEITS!".
- **Flutlicht** (floodlight) dark mode, switched with the ⚽ button or following the system setting.

Photos are never filtered, recoloured or transformed: the zine look stays around them. Fonts ship with the theme (Anton, Courier Prime, Special Elite, Stardos Stencil; licences in `themes/kiezkicker/assets/fonts/`), so the theme makes no third-party requests.

## Switching Themes

1. Set `theme:` in `site/config/site.yaml` to the new theme's name.
2. Run `npm run build`. A clean build isn't needed: every build renders all pages again and replaces the theme's files in `dist/`, so nothing of the old theme is left. Processed photos don't depend on the theme and stay cached. `npm run dev` rebuilds by itself when `site.yaml` changes.
3. Deploy as usual.

Switching doesn't touch anything in `site/` and keeps every URL, so links, bookmarks and the feed keep working. You can switch back at any time the same way.

Worth knowing:

- **Deploy with deletion.** With rsync, use `--delete` (as in the [deployment guide](deployment.md)) so the old theme's files are removed from the server. Without it they stay there unused.
- **Browser caches.** All themes load their stylesheet from the same address (`assets/theme/css/style.css`). For a short time after deploying, a visitor's browser may still use the old cached stylesheet with the new pages (on GitHub Pages for up to about 10 minutes). A reload fixes it.
- **Your own copy wins.** If `site/themes/<name>/` exists, it is used instead of the built-in theme of that name, even if it's an old copy.
- **Dark mode choice is kept.** Visitors who picked light or dark mode keep that choice in the new theme.

## Theme Structure

Each theme lives in its own folder:

```
themes/editorial/
├── manifest.yaml        # Theme metadata
├── templates/           # Nunjucks HTML templates
│   ├── base.html        # Base layout (all pages extend this)
│   ├── homepage.html    # Homepage (/)
│   ├── gallery-index.html  # Gallery listing (/photography/)
│   ├── gallery.html     # Single gallery page
│   ├── photo.html       # Photo permalink page
│   ├── blog-index.html  # Blog listing (/blog/)
│   ├── blog-post.html   # Single blog post
│   ├── page.html        # Simple page (about, contact)
│   ├── tag-index.html   # All tags (/tags/)
│   ├── tag.html         # Photos with one tag (/tags/<tag>/)
│   ├── location-index.html  # All locations (/locations/)
│   ├── location.html    # Photos from one location (/locations/<location>/)
│   ├── 404.html         # Not found page
│   ├── feed.xml         # RSS feed
│   ├── sitemap.xml      # Sitemap
│   └── partials/        # Optional: your own includes ({% include "partials/…" %})
└── assets/              # Static assets (copied to dist/assets/theme/)
    ├── css/
    │   ├── style.css    # Main stylesheet
    │   └── lightbox.css # PhotoSwipe caption styles
    └── js/
        └── lightbox.js  # PhotoSwipe integration
```

## Manifest

Every theme needs a `manifest.yaml`:

```yaml
name: editorial
description: A clean, magazine-inspired theme for photography portfolios
version: "1.0.0"
author: Obscura
```

## Customising the Editorial Theme

The editorial theme uses CSS custom properties for all colours, typography, and spacing. Override them in your own CSS or modify `style.css` directly.

### Key Custom Properties

```css
:root {
  /* Typography */
  --font-display: 'Playfair Display', Georgia, serif;
  --font-body: -apple-system, BlinkMacSystemFont, sans-serif;
  --font-size-base: 1rem;

  /* Colours */
  --color-bg: #faf9f7;
  --color-text: #1a1917;
  --color-text-secondary: #6b6860;
  --color-accent: #8b4513;
  --color-border: #e8e6e1;

  /* Spacing */
  --space-sm: 0.5rem;
  --space-md: 1rem;
  --space-lg: 2rem;
  --space-xl: 4rem;

  /* Layout */
  --content-width: 72rem;
  --content-narrow: 42rem;
}
```

### Dark Mode

The editorial theme includes automatic dark mode via `@media (prefers-color-scheme: dark)`. It overrides the colour custom properties for dark backgrounds and light text.

## Customising a Built-in Theme

The easiest way to customise is to fork a built-in theme:

```bash
cp -r themes/editorial site/themes/editorial
```

Now edit `site/themes/editorial/` freely — your copy takes priority over the built-in one. When Obscura updates the built-in theme, your copy is unaffected.

## Creating a New Theme

1. Create a folder under `site/themes/` with your theme name (or copy a built-in theme there under a new name)
2. Add a `manifest.yaml`
3. Create the required templates (see the list above)
4. Add your CSS/JS in `assets/`
5. Set `theme: your-theme-name` in `site/config/site.yaml`

Follow the [rules every theme must follow](#rules-every-theme-must-follow).

### Template Variables

All templates have access to:

- `site` — the full site configuration object. Key fields: `title`, `subtitle`, `description`, `base_url`, `base_path`, `theme`, `license`, `default_photographer`, `hero_image`, `recent_shots_count`, `gallery_default_layout`, `photo_display_fields`, `lightbox_display_fields`, `social_links`, `navigation`, `images`
- `current_year` — the current year (for copyright notices)
- `build_month` — the month of the build as `MM/YYYY`, in local time (Kiezkicker prints it as the issue number)

The homepage also gets:

- `galleries` — the listed galleries (those with `listed: true`), in the order of `galleries.yaml`

The blog index (`blog-index.html`) also gets:

- `post_photos` — for each post, by slug, the first photo embedded in it (the one used as its social preview image), or `null`. Kiezkicker shows it on the lead story; a theme can ignore it.

### Template Filters

| Filter | Description | Example |
|--------|-------------|---------|
| `dateformat` | Format a date | `{{ date \| dateformat("YYYY-MM-DD") }}` |
| `datereadable` | Human-readable date | `{{ date \| datereadable }}` → "15 June 2024" |
| `isodate` | ISO 8601 calendar date, for `<time datetime>` | `{{ date \| isodate }}` → "2024-06-15" |
| `rfc822` | RFC 822 date, for RSS `<pubDate>` | `{{ date \| rfc822 }}` → "Sat, 15 Jun 2024 00:00:00 GMT" |
| `srcset` | Generate srcset from variants | `{{ photo.variants \| srcset }}` |
| `sizes` | Generate sizes attribute | `{{ photo \| sizes }}` |
| `bestvariant` | Get best variant for width | `{{ variants \| bestvariant(800) }}` |
| `responsiveimg` | Full `<img>` tag | `{{ photo \| responsiveimg("class") }}` |
| `graphemes` | Split text into characters, keeping emoji and accents whole | `{% for ch in title \| graphemes %}` |
| `bareslug` | Extract photo slug from namespaced slug | `{{ photo.slug \| bareslug }}` |
| `url` | Build URL with base_path; non-ASCII characters are percent-encoded | `{{ "/blog/" \| url }}` |
| `absurl` | Build absolute URL with base_url; non-ASCII characters are percent-encoded | `{{ "/blog/" \| absurl }}` |
| `truncatewords` | Truncate to N words | `{{ text \| truncatewords(50) }}` |
| `safe_html` | Mark as safe (no escaping) | `{{ html \| safe_html }}` |

### Display Fields

Templates can check `site.photo_display_fields` and `site.lightbox_display_fields` to conditionally show metadata. These are arrays of field names (`date`, `camera`, `lens`, `settings`, `location`, `tags`, `photographer`, `license`). Users can configure these additively (`[date, camera]`) or by exclusion (`[-photographer]`); by the time templates see them, exclusions have already been resolved to a plain array:

```nunjucks
{% if "date" in site.photo_display_fields %}
  {# render date #}
{% endif %}
```

The lightbox reads its field list from the `data-lightbox-fields` attribute on the gallery grid element (a comma-separated string of the same field names).

### Page-Specific Variables

Each template receives specific context variables. Refer to the editorial theme templates for examples.

## Rules Every Theme Must Follow

These rules apply to every theme, built-in or custom. `npm test` checks the testable ones for every built-in theme (`test/theme-contract.test.ts`); for a custom theme, check them yourself.

How built-in themes are tested:

- **Shared checks, for every theme:** `test/theme-contract.test.ts` and the recovery round trip in `test/recover/roundtrip.test.ts` find the built-in themes through their `manifest.yaml`, so a new theme is checked without writing a test. They check that all required templates exist and the build succeeds, that every sitemap URL renders, the generator and viewport tags on every page, that no requests go to third parties, relative asset URLs in the CSS, the recovery hooks on every page type, and that `npm run recover` rebuilds the site.
- **Theme-specific tests, for its look:** a theme with its own design adds its own tests, like `test/kiezkicker*.test.ts` for Kiezkicker's phone layout, menu, lightbox caption and scripts. Editorial's look is covered by the core tests, which build with the default theme.

### Responsive

Every theme has to work on phones. Write the CSS mobile-first and check:

- `<meta name="viewport" content="width=device-width, initial-scale=1">` in `base.html`.
- **No horizontal scrolling** at any width down to 320px. Rotated, shadowed or decorative elements stay inside the viewport.
- **Navigation** collapses behind a toggle on small screens and stays reachable; tap targets are at least 44×44px.
- **Long text wraps:** a 40-character site title, long photo titles, places and EXIF values never overflow.
- **Nothing depends on hover:** touch screens have none. Hover effects belong in `@media (hover: hover)`.
- **Contrast** meets WCAG AA in light and dark mode: 4.5:1 for body text, 3:1 for large text.

Check every page type (homepage, gallery index, gallery, photo, lightbox, blog index, post, page, tag and location pages, 404) at 320, 375, 768, 1024 and 1440px, in light and dark mode.

### Generator tag

`base.html` must emit the generator tag, so `npm run recover` can identify the site and its theme (ADR-015):

```html
<meta name="generator" content="Obscura {{ build_timestamp }}" data-theme="{{ site.theme }}" data-version="{{ obscura_version }}">
```

### Recovery hooks

`npm run recover` rebuilds a site's content from its HTML. It finds the content by these selectors, so a theme must keep them with the same meaning and text. You may add elements and classes around them, but not rename, remove or restructure them.

| Page | Selectors |
|---|---|
| every page | `meta[name="generator"]`, `meta[name="description"]`, `meta[property="og:url"]`, `title`, `header .site-title`, `header .site-title a`, `.site-title__separator`, `.site-title__subtitle`, `nav.site-nav > a[href]`, `footer .site-credit`, `footer .social-links a[href]` |
| homepage | `img.hero__image`, `.hero__subtitle`, `section.homepage-intro` |
| gallery index and gallery | `.gallery`, `.gallery-content`, `.page-subtitle`, `h1`, `a` |
| photo page | `.photo-detail__title`, `.photo-detail__image img`, `.photo-detail__caption`, `.photo-meta__label`, `.photo-meta__value`, `a.tag`, `time` |
| blog post | `article`, `h1`, `time`, `.post-body`, `.post-list__tags .tag` |
| simple page | `main.page, main`, `h1`, `.page-body` |
| posts and pages | `div.photo-card` (rendered by Obscura from photo shortcodes) |

- **Photo metadata labels are part of the contract.** Each value is found by the exact text of its `.photo-meta__label`: `Date`, `Camera`, `Lens`, `Settings`, `Location`, `Photographer`, `License`, `Tags`. Keep these English labels verbatim, each with its `.photo-meta__value` in the same parent element.
- **The text of `header .site-title a`** must read exactly as `site.title`, however the title is styled (Kiezkicker wraps each letter in a span).

Selectors for optional content (subtitle, caption, social links, site credit) only matter if the theme shows that content. The parsers in `src/recover/` are the source of truth; this table is a snapshot.

### No third-party requests

Ship fonts, scripts and images with the theme. No CDN links, no `@import`, no external `url()` in CSS.

### Relative URLs in CSS

Theme assets are served from `assets/theme/`, and sites may live under a sub-path (`base_url: https://example.com/photos/`). Reference files from CSS relative to the stylesheet (`url('../fonts/anton-regular.woff2')`), never from the site root (`url('/assets/…')`).
