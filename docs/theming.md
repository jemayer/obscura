# Theming Guide

- **Using a theme:** [the built-in themes](#built-in-themes), [switching](#switching-themes), [changing colours, fonts and more](#customising-a-built-in-theme)
- **Writing a theme:** [first steps](#creating-a-new-theme), [structure](#theme-structure), [template reference](#template-reference), [rules](#rules-every-theme-must-follow)

## Built-in vs. Custom Themes

Obscura has two theme locations:

- **`themes/`** — built-in themes shipped with Obscura (updated by upstream)
- **`site/themes/`** — your custom themes (never touched by upstream)

When you set `theme: foo` in `site/config/site.yaml`, Obscura checks `site/themes/foo/` first, then falls back to `themes/foo/`. This means you can override a built-in theme by copying it to `site/themes/` and modifying it there — no merge conflicts on upstream updates.

Only the active theme's `templates/` folder is searched: a theme must bring every template it needs, and themes never inherit from each other.

## Built-in Themes

Obscura ships with four themes. Switch between them with one line in `site/config/site.yaml`. Each theme describes itself in a `README.md` in its folder: what it looks like, which custom properties to tweak, and its tests.

### Editorial (default)

```yaml
theme: editorial
```

![The Editorial homepage: a light header with the title and menu, and the hero photo across the full width with the site title and subtitle set over it](assets/editorial-01.jpg)

A clean, magazine-inspired theme with automatic dark mode: the hero photo across the full width, galleries as a grid or masonry, and quiet typography around the photos. More in its [README](../themes/editorial/README.md), including the custom properties to tweak.

### Kiezkicker

```yaml
theme: kiezkicker
```

![The Kiezkicker homepage: a zine cover with a ransom-note title, a big masthead and the hero photo with a NEU! sticker](assets/kiezkicker-01.jpg)

A 90s fanzine from the Kiez: photocopied paper, tape, label-maker strips and a typewriter. English with German accents. The homepage is a zine cover with a ransom-note title, thumbnails are pasted in with tape, photo data is typed on an index card, the blog reads like the contents page of an issue, and the dark mode is called Flutlicht. On phones the zine gets quieter: two-column contact sheets edged like 35mm film and a ransom-note menu. Photos are never filtered, and the fonts ship with the theme.

Everything the theme does, on wide screens and on phones, is described in its [README](../themes/kiezkicker/README.md).

### Newspaper

```yaml
theme: newspaper
```

![The Newspaper front page: a masthead with the site title and its tagline over a dateline between double rules, the hero photo as the lead story with headline and standfirst, and "In this edition" in a side column](assets/newspaper-01.jpg)

A classical broadsheet set in type: warm newsprint, press ink, heavy serif headlines, double rules and a press-red accent, with small monospace labels. The front page has a masthead and a lead photo, the journal reads like a newspaper's pages with drop caps and pull quotes, and the dark mode is the paper's Late Edition. Galleries are printed as picture spreads: blocks of six photos in a large and a small row, numbered, with a captions block under each. Every page also works without photo titles: captions fall back to place and date. Photos are never filtered, and the fonts ship with the theme. More in its [README](../themes/newspaper/README.md).

### Boutique

```yaml
theme: boutique
```

![The Boutique homepage: a landscape photo and an upright one side by side across the whole width, uncropped, and below them on black the site title in heavy, narrow type and a yellow button](assets/boutique-01.jpg)

A poster: very large, narrow headlines, calm full-width bands in white, grey and black, and a film-box yellow used sparingly. Photos are never cropped, except in the blog overview: galleries set them in rows of equal height, whatever their shape. This is the only layout, so `gallery_default_layout` and `layout` don't apply. With a mouse, title and place appear on the photo; on touch screens they stand below it. Photo page and lightbox show the photo on black, in light mode too. The font ships with the theme. More in its [README](../themes/boutique/README.md).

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

## Customising a Built-in Theme

The easiest way to customise is to fork a built-in theme, without its tests (they only run inside the Obscura repo, and nothing under `site/` is tested):

```bash
cp -r themes/editorial site/themes/editorial
rm -r site/themes/editorial/tests
```

Every theme keeps its colours, typography and spacing in CSS custom properties at the top of `assets/css/style.css`; the theme's `README.md` lists the ones worth knowing. Now edit `site/themes/editorial/` freely — your copy takes priority over the built-in one. When Obscura updates the built-in theme, your copy is unaffected.

## Creating a New Theme

1. Create a folder under `site/themes/` with your theme name (or copy a built-in theme there under a new name, without its `tests/`)
2. Add a [`manifest.yaml`](#manifest)
3. Create the required templates (see [Theme Structure](#theme-structure))
4. Add your CSS/JS in `assets/`
5. Set `theme: your-theme-name` in `site/config/site.yaml`

What templates can use is in the [Template Reference](#template-reference). Follow the [rules every theme must follow](#rules-every-theme-must-follow).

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

A built-in theme also has a `README.md` describing it and a `tests/` folder with its own tests (see [How built-in themes are tested](#rules-every-theme-must-follow)). Neither is ever copied to `dist/`: the build reads only `manifest.yaml` and `templates/`, and copies only `assets/`. Both are optional for your own themes.

## Manifest

Every theme needs a `manifest.yaml`:

```yaml
name: editorial
description: A clean, magazine-inspired theme for photography portfolios
version: "1.0.0"
author: Obscura
```

## Template Reference

### Template Variables

All templates have access to:

- `site` — the full site configuration object. Key fields: `title`, `subtitle`, `description`, `base_url`, `base_path`, `theme`, `language`, `license`, `default_photographer`, `hero_image`, `recent_shots_count`, `gallery_default_layout`, `photo_display_fields`, `lightbox_display_fields`, `social_links`, `navigation`, `images`
- `nav_items` — the menu from `navigation` in `site.yaml`, or the default menu, ready to link. See [Navigation](#navigation)
- `current_year` — the current year (for copyright notices)
- `build_month` — the month of the build as `MM/YYYY`, in local time (Kiezkicker and Newspaper print it as the issue number)
- `build_timestamp` — date and time of the build as `YYYYMMDD-HH:MM:SS`, in local time
- `obscura_version` — the version of Obscura that built the site, e.g. `0.6.1`; `build_timestamp` and this one are needed for the [generator tag](#generator-tag)
- `obscura_version_full` — the version for people to read, as in the built-in themes' footers. When Obscura was updated past a release, it says how far: `0.6.1+3 (13a0d60)` is three commits to Obscura's code after 0.6.1, the newest being `13a0d60`. Commits to your `site/` don't count. Without the git history (a ZIP download, a shallow clone, a fork without Obscura's tags) it is the same as `obscura_version`
- `tag_page_slugs` — the slugs of all tags that have a tag page. Tag pages are built from the tags of the photos the galleries show, so a tag used only by blog posts, or only by hidden photos (`listed: false` in the sidecar), has none
- `location_page_slugs` — the slugs of all locations that have a location page; likewise, a location only hidden photos have has none

Link a tag or location only when its page exists, both on photo pages and for post tags. On a photo page:

```njk
{% for tag in photo.metadata.tags %}
  {% if (tag | slugifytag) in tag_page_slugs %}<a class="tag" href="{{ ('/tags/' + (tag | slugifytag) + '/') | url }}">{{ tag }}</a>{% else %}<span class="tag tag--no-page">{{ tag }}</span>{% endif %}
{% endfor %}

{% if (photo.metadata.location | slugifylocation) in location_page_slugs %}<a href="{{ ('/locations/' + (photo.metadata.location | slugifylocation) + '/') | url }}">{{ photo.metadata.location }}</a>{% else %}{{ photo.metadata.location }}{% endif %}
```

On photo pages, the built-in themes show a tag without a page muted (`tag--no-page`, no hover) and a location without a page as plain text; Editorial, Newspaper and Boutique show post tags without a page as a plain `<span class="tag">`. A theme that always links them links hidden photos to pages that don't exist.

What each template gets on top of that is listed under [Page-Specific Variables](#page-specific-variables).

### Navigation

Each item of `nav_items` has:

- `label` — the text
- `href` — the finished address, including `base_path`: don't pass it through `url` again
- `external` — `true` for a link to another site, which opens in a new tab
- `navKey` — for highlighting the current section: `photography`, `tags`, `locations`, `blog`, a page's slug, or `null`

Every template that belongs to a section sets a variable of its own, which `base.html` compares with `navKey`. In `gallery.html`, for example, after `{% extends "base.html" %}`:

```njk
{% set nav_current = 'photography' %}
```

In `base.html`:

```njk
<nav class="site-nav">
  {% for item in nav_items %}
  <a href="{{ item.href }}"{% if item.navKey and nav_current == item.navKey %} aria-current="page"{% endif %}{% if item.external %} target="_blank" rel="noopener noreferrer"{% endif %}>{{ item.label }}</a>
  {% endfor %}
</nav>
```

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
| `photoalt` | Image description of a photo: its title; for "Untitled", place and date are added; without a title, place and date alone, or else the file name | `alt="{{ photo \| photoalt }}"` → "Untitled. Montreal, 24 August 2024." |
| `graphemes` | Split text into characters, keeping emoji and accents whole | `{% for ch in title \| graphemes %}` |
| `bareslug` | Extract photo slug from namespaced slug | `{{ photo.slug \| bareslug }}` |
| `slugifytag` | The URL slug of a tag, as its tag page uses it | `{{ ('/tags/' + (tag \| slugifytag) + '/') \| url }}` |
| `slugifylocation` | The URL slug of a location, as its location page uses it | `{{ ('/locations/' + (location \| slugifylocation) + '/') \| url }}` |
| `licenselabel` | The readable name of a license; custom text stays as it is | `{{ "CC-BY-4.0" \| licenselabel }}` → "CC BY 4.0" |
| `licenseurl` | The address of a Creative Commons license, or an empty string for any other | `{{ "CC-BY-4.0" \| licenseurl }}` → "https://creativecommons.org/licenses/by/4.0/" |
| `url` | Build URL with base_path; non-ASCII characters are percent-encoded | `{{ "/blog/" \| url }}` |
| `absurl` | Build absolute URL with base_url; non-ASCII characters are percent-encoded | `{{ "/blog/" \| absurl }}` |
| `truncatewords` | Truncate to N words | `{{ text \| truncatewords(50) }}` |
| `safe_html` | Mark as safe (no escaping) | `{{ html \| safe_html }}` |
| `jsonscript` | A value as JSON that is safe inside a `<script>` element, e.g. JSON-LD | `"description": {{ caption \| jsonscript }}` |

### Display Fields

Templates can check `site.photo_display_fields` and `site.lightbox_display_fields` to conditionally show metadata. These are arrays of field names (`date`, `camera`, `lens`, `settings`, `location`, `tags`, `photographer`, `license`). Users can configure these additively (`[date, camera]`) or by exclusion (`[-photographer]`); by the time templates see them, exclusions have already been resolved to a plain array:

```nunjucks
{% if "date" in site.photo_display_fields %}
  {# render date #}
{% endif %}
```

The lightbox reads its field list from the `data-lightbox-fields` attribute on the gallery grid element (a comma-separated string of the same field names).

### Page-Specific Variables

| Template | Variables |
|---|---|
| `homepage.html` | `hero` (an [entry](#objects), or not set when there is no suitable photo), `hero_second` (an entry for a photo beside it; not set when `hero_image` names a single photo or there is no suitable one), `recent_photos` (entries, newest first), `galleries`, `recent_posts` (the five newest posts), `homepage_content` (HTML of the [homepage text](./content-model.md#homepage-text), if any) |
| `gallery-index.html` | `galleries`, `gallery_index_content` (HTML of `site/content/photos/index.md`, if any) |
| `gallery.html` | `gallery`, `galleries` |
| `photo.html` | `photo`, `gallery`, `back_links` (the posts that show this photo) |
| `blog-index.html` | `posts` (newest first), `post_photos` |
| `blog-post.html` | `post`, `og_image` (the first photo embedded in the post, or `null`) |
| `page.html` | `page` |
| `tag-index.html` | `tag_pages` |
| `tag.html` | `tag_page` |
| `location-index.html` | `location_pages` |
| `location.html` | `location_page` |
| `404.html` | none |
| `feed.xml` | `posts` |
| `sitemap.xml` | `galleries`, `posts`, `pages`, `tag_pages`, `location_pages` |

`galleries` are the listed galleries in the order of `galleries.yaml`. Only in `sitemap.xml` they are all galleries: list a gallery's own page there only when `gallery.listed` is true.

`post_photos` holds, for each post, by slug, the first photo embedded in it (the one used as its social preview image), or `null`. Kiezkicker and Newspaper show it on the lead story, Boutique on every post of the blog index; a theme can ignore it.

In `gallery.html`, `galleries` is the same list the gallery index gets. A theme can use it to number galleries or link the previous and next one (Newspaper does), or ignore it. Unlisted galleries get a page too, but they aren't in `galleries`, so their page has no previous or next gallery.

#### Objects

The fields of the objects above. `src/types.ts` is the source of truth.

- **Photo:** `slug` (with its gallery, `street/morning-light`; use `bareslug` for the last part), `gallerySlug`, `variants` (each with `width`, `height` and `path`; for `srcset` and `bestvariant`), `thumbnailPath`, `metadata`
- **Photo metadata** (`photo.metadata`), sidecar and EXIF already merged: always set are `title`, `location`, `caption`, `photographer` (each may be an empty string), `tags` (may be empty) and `license`; only if known: `date`, `camera`, `lens`, `focal_length`, `iso`, `aperture`, `shutter_speed`, `gps_lat`, `gps_lon`. `focal_length` and `shutter_speed` come without their unit (`50`, `1/250`, `0.8`, `2`): add "mm" and "s" in the template. Showing the coordinates publishes where a photo was taken; no built-in theme does
- **Gallery:** `slug`, `title`, `description`, `listed`, `layout` (not set unless `galleries.yaml` sets it: use `gallery.layout or site.gallery_default_layout`), `photos` (newest first), `hiddenPhotos`, `renderedContent` (HTML of the gallery's `index.md`, if any)
- **Entry:** a photo with the gallery it belongs to, as `photo` and `gallery`. Used where photos of several galleries are mixed
- **Post:** `slug`, `frontmatter` (`title`, `date`, `tags`, `summary`), `renderedContent` (HTML), `excerpt` (the first 50 words as plain text, for posts without a `summary`; empty if the post has only photos), `content` (the Markdown source)
- **Page:** `slug`, `frontmatter.title`, `renderedContent` (HTML)
- **Tag page:** `tag` (the name, in lower case), `slug`, `photos` (entries, newest first)
- **Location page:** `location` (the name, in lower case), `slug`, `photos` (entries, newest first)

HTML such as `renderedContent` and `homepage_content` needs the `safe_html` filter, or it shows up as text. Paths such as `variants[0].path` need `url`.

#### Quotes

Inside the `<blockquote>` of a Markdown text, the parts of a quote have classes. Without styles for them, the quote looks as it was typed.

- `.quote-text`: the text of a paragraph. An inline element, so a background can follow the lines. A paragraph with a photo has none
- `.quote-dash` and `.quote-source`: the dash and the name after the closing quotation mark, if there is a source (see [Markdown](./content-model.md#markdown)). Hide the dash if the source gets its own line

#### Hidden photos

A photo with `listed: false` in its sidecar is in no list (see [Unlisted galleries and hidden photos](./content-model.md#unlisted-galleries-and-hidden-photos)). Obscura does the work, so a theme needs nothing for the lists:

- `gallery.photos` holds only the photos the gallery shows. Every list a theme builds from it (the grid, the cover, the count, the lightbox, "photo N of M", previous/next) leaves hidden photos out without knowing about them.
- `gallery.hiddenPhotos` holds the hidden ones, if there are any. A theme rarely needs it.
- On a hidden photo's own page, `photo.metadata.listed` is `false` (otherwise it isn't set), and `gallery.photos` doesn't contain the photo, so a position or previous/next computed from it simply doesn't appear.
- Mark a hidden photo's page for recovery: `<div class="photo-detail"{% if photo.metadata.listed == false %} data-listed="false"{% endif %}>` (see the recovery hooks).

## Rules Every Theme Must Follow

These rules apply to every theme, built-in or custom. `npm test` checks the testable ones for every built-in theme (`test/theme-contract.test.ts`); for a custom theme, check them yourself.

How built-in themes are tested:

- **Shared checks, for every theme:** `test/theme-contract.test.ts` and the recovery round trip in `test/recover/roundtrip.test.ts` find the built-in themes through their `manifest.yaml`, so a new theme is checked without writing a test. They check that all required templates exist and the build succeeds, that every sitemap URL renders, the generator and viewport tags on every page, the site language on every page and in the feed, that long words may break (`overflow-wrap` on `body`), that the photo page's photo and the photos in posts carry their size, that no requests go to third parties, relative asset URLs in the CSS, that sidecar text can't break out of the photo page's JSON-LD script, the recovery hooks on every page type, that the lightbox has a name and announces each photo, that it leaves clicks with Cmd, Ctrl, Shift or Alt to the browser, that a photo page links to the previous and next photo (never to hidden photos or from unlisted galleries) and a post to all posts, and that `npm run recover` rebuilds the site.
- **Theme-specific tests, in the theme's folder:** each built-in theme keeps the tests that hold for it alone in `themes/<name>/tests/`, like Kiezkicker's phone layout, menu, lightbox caption and scripts, or Editorial's subtitle in the header. `npm test`, the type check, lint and format cover them like `test/`. Core behaviour that merely renders through the default theme stays in `test/`. The theme contract also checks that every built-in theme has a `README.md`, keeps its tests in `tests/`, and ships neither into `dist/`. See [ADR-020](adr/ADR-020-self-contained-themes.md).

### Text inside a script

Text from sidecars and config is written by people and can contain anything, including `</script>`. Inside HTML, Nunjucks escapes it. Inside a `<script>` element (JSON-LD, inline data) it doesn't help: write values there with `jsonscript`, never with `dump | safe`. `dump` produces valid JSON but leaves `</script>` intact, which closes the element and turns the rest of the text into HTML.

```nunjucks
<script type="application/ld+json">
{ "name": {{ photo.metadata.title | jsonscript }} }
</script>
```

### Responsive

Every theme has to work on phones. Write the CSS mobile-first and check:

- `<meta name="viewport" content="width=device-width, initial-scale=1">` in `base.html`.
- **No horizontal scrolling** at any width down to 320px. Rotated, shadowed or decorative elements stay inside the viewport.
- **Navigation** collapses behind a toggle on small screens and stays reachable; tap targets are at least 44×44px.
- **Long text wraps:** a 40-character site title, long photo titles, places and EXIF values never overflow.
- **Nothing depends on hover:** touch screens have none. Hover effects belong in `@media (hover: hover)`.
- **Contrast** meets WCAG AA in light and dark mode: 4.5:1 for body text, 3:1 for large text.

Check every page type (homepage, gallery index, gallery, photo, lightbox, blog index, post, page, tag and location pages, 404) at 320, 375, 768, 1024 and 1440px, in light and dark mode.

### Long words

Titles, captions and tags come from users, and some are long: a German compound such as "Grundstücksverkehrsgenehmigungszuständigkeitsübertragungsverordnung", a tag written as one word, a URL. None of them may widen the page or be cut off, except where the whole text is one tap away: the lightbox captions in Editorial, Kiezkicker and Newspaper, and on phones the gallery title in the link back from a photo, end in dots. What the built-in themes do:

- `overflow-wrap: break-word` on `body`: a word breaks only when it doesn't fit on a line at all; ordinary words never break.
- Headings hyphenate in the page's language (`hyphens: auto`, relying on `<html lang>`), limited to long words (`hyphenate-limit-chars: 12 5 5`), so short words stay whole.
- Grid columns and flex items that hold text may shrink below their longest word: `minmax(0, 1fr)` instead of `1fr`, `min-width: 0` on flex items.

Check a theme with long titles at 320px.

### Image descriptions

Screen readers read out the `alt` text of a photo. Take it from the `photoalt` filter, so every page describes a photo the same way:

```html
<img src="…" alt="{{ photo | photoalt }}">
```

If the photo is only decoration, because a link next to it already says the same, use an empty `alt=""`. The built-in themes do this for some covers.

### Lightbox and screen readers

PhotoSwipe opens a dialog without a name and says nothing when the photo changes. The built-in themes add both in `assets/js/lightbox.js`:

- `aria-label="Photo viewer"` and `aria-modal="true"` on `lightbox.element`: the dialog has a name, and screen readers leave out the page behind it.
- A visually hidden element with `role="status"` that gets a new text with every photo: "Photo 2 of 9: Rain. Berlin, 2024.", from the photo's `alt` text.

### Space for photos

Give every photo `width` and `height`, from the variant in `src`. The browser then knows the photo's shape and keeps its space free; without them, everything below jumps down when the photo arrives:

```html
{% set variant = photo.variants | bestvariant(2400) %}
<img src="{{ variant.path | url }}" width="{{ variant.width }}" height="{{ variant.height }}" …>
```

In the CSS, set a width and `height: auto`, as in `width: 100%; height: auto`. Without `height: auto`, the photo is distorted; with `width: auto`, Chrome and Firefox keep no space free. A box with a fixed height or `aspect-ratio` around the photo works too.

**Photos in posts, pages and gallery texts** (`.photo-card img`) and the `responsiveimg` filter get `width` and `height` from Obscura, plus the ratio as `--photo-ratio`. Use it when a photo's height is limited and the box should fit its shape, so that an upright photo becomes narrower:

```css
.photo-card img {
  width: calc(80vh * var(--photo-ratio));
  max-width: 100%;
  height: auto;
  max-height: 80vh;
}
```

Images written in plain Markdown (`![…](…)`) have no known size, so the text below them still moves. The photo shortcode avoids that.

### Slow connections

On your own computer photos arrive at once, so a page that jumps while they load looks fine. Test templates and CSS that place photos with a slow connection too, at least the homepage, a photo page and a post with photos, on a wide and a narrow screen:

1. Run `npm run dev` and open the page in Chrome.
2. In the developer tools, open **Network**, tick **Disable cache** and choose **Slow 4G** instead of **No throttling**. (Firefox has the same menu in its Network tab.)
3. Reload. Before the photos arrive, their space must be free and nothing may overlap; when they arrive, nothing may move.

In a script, for example with [Playwright](https://playwright.dev/) (not part of Obscura), hold the photos back in the browser and compare the page's height before and after:

```js
let release;
const wait = new Promise((resolve) => (release = resolve));
await page.route('**/assets/images/**', async (route) => {
  await wait;
  await route.continue();
});
const height = () => page.evaluate(() => document.documentElement.scrollHeight);

await page.goto(url, { waitUntil: 'domcontentloaded' });
// not document.fonts.ready: in WebKit it waits for the photos too
await page.waitForFunction(() =>
  [...document.fonts].every((font) => font.status !== 'loading'),
);
const before = await height();
release();
await page.waitForLoadState('load');
const after = await height(); // at most a few pixels of rounding apart
```

Check Chromium, Firefox and WebKit: they don't all reserve space in the same cases.

### Language

Declare the site's language on every page and in the feed, so browsers hyphenate and screen readers pronounce the text in the right language:

```nunjucks
<html lang="{{ site.language }}">
```

```xml
<language>{{ site.language }}</language>
```

`site.language` is always set: the `language` from `site.yaml` as a canonical language tag (`en`, `de`, `de-CH`), or `en` when it isn't set.

### Generator tag

`base.html` must emit the generator tag, so `npm run recover` can identify the site and its theme (ADR-015):

```html
<meta name="generator" content="Obscura {{ build_timestamp }}" data-theme="{{ site.theme }}" data-version="{{ obscura_version }}"{% if site.default_photographer %} data-default-photographer="{{ site.default_photographer }}"{% endif %}>
```

`data-default-photographer` is how recovery finds `default_photographer`. Without it, recovery only knows the name if the footer shows it (`footer .site-credit`, "Photography by …") or all photos have the same one.

### Recovery hooks

`npm run recover` rebuilds a site's content from its HTML. It finds the content by these selectors, so a theme must keep them with the same meaning and text. You may add elements and classes around them, but not rename, remove or restructure them.

| Page | Selectors |
|---|---|
| every page | `meta[name="generator"]`, `meta[name="description"]`, `meta[property="og:url"]`, `title`, `header .site-title`, `header .site-title a`, `.site-title__separator`, `.site-title__subtitle`, `nav.site-nav > a[href]`, `footer .site-credit`, `footer .social-links a[href]` |
| homepage | `.gallery-grid[data-default-layout]` (`site.gallery_default_layout`), `img.hero__image`, `img.hero__second-image` (only if the theme shows `hero_second`), `.hero__subtitle`, `section.homepage-intro` |
| gallery index | `.gallery-index-content` (the overview's own text, `gallery_index_content`) |
| gallery | `.gallery-grid[data-default-layout]` (`gallery.layout or site.gallery_default_layout`; leave the attribute out if the theme has no layouts) |
| gallery index and gallery | `.gallery`, `.gallery-content`, `.page-subtitle`, `meta[property="og:description"]` (the gallery's description, also when `.page-subtitle` isn't shown), `h1`, `a` |
| photo page | `.photo-detail__title`, `.photo-detail__image img`, `.photo-detail__caption`, `.photo-meta__label`, `.photo-meta__value`, `a.tag`, `time`, `.photo-detail[data-listed="false"]` (on a hidden photo's page) |
| blog post | `article`, `h1`, `time`, `.post-body`, `.post-list__tags .tag` |
| simple page | `main.page, main`, `h1`, `.page-body` |
| posts, pages, homepage and gallery texts | `div.photo-card` (rendered by Obscura from photo shortcodes) |

- **Photo metadata labels are part of the contract.** Each value is found by the exact text of its `.photo-meta__label`: `Date`, `Camera`, `Lens`, `Settings`, `Location`, `Photographer`, `License`, `Tags`. Keep these English labels verbatim, each with its `.photo-meta__value` in the same parent element.
- **The text of `header .site-title a`** must read exactly as `site.title`, however the title is styled (Kiezkicker wraps each letter in a span).

Selectors for optional content (subtitle, caption, social links, site credit) only matter if the theme shows that content. The parsers in `src/recover/` are the source of truth; this table is a snapshot.

### No third-party requests

Ship fonts, scripts and images with the theme. No CDN links, no `@import`, no external `url()` in CSS.

### Relative URLs in CSS

Theme assets are served from `assets/theme/`, and sites may live under a sub-path (`base_url: https://example.com/photos/`). Reference files from CSS relative to the stylesheet (`url('../fonts/anton-regular.woff2')`), never from the site root (`url('/assets/…')`).
