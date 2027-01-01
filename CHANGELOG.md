# Changelog

## 0.7.0 — 2027-01-01

A fourth theme, and a better view in the other three. Boutique is a poster in very large type that gives your photos room to breathe. In every built-in theme, photo pages now lead to the previous and next photo, pages keep still while photos load, and screen readers announce each photo in the lightbox. Plus camera data from WebP files, correct shutter speeds, and a sidecar editor that keeps what you typed.

### Upgrading from 0.6.1

- **Run `npm install` this time:** a dependency has changed, and the build stops without it. No clean build needed: pull, `npm install`, then `npm run build`. Checked on a real site with 324 photos, in Editorial, Kiezkicker and Newspaper: images are taken from the cache, and your content is not touched. Every page changes a little, at least in its footer.
- **New warnings may show up** for sidecar values that can't be read, such as `tags: street, berlin` (not a list) or `date: last summer`. Until now they were ignored, or shown as they were.
- **WebP photos can move within their gallery,** because Obscura now reads the date they were taken.
- **Page addresses stay the same, with one exception:** number tags that YAML used to shorten, such as `1.10` (read as 1.1) or `007` (read as 7). They now show as you typed them, so the page of `007` moves from `/tags/7/` to `/tags/007/`.
- **Shutter speeds in existing sidecars** now show correctly where Obscura can tell what was meant: `2s` as "2s" instead of "2ss", and `1/Infinity` counts as empty. The files aren't changed. One case needs you: for exposures between 1/4 and 1 second, Obscura up to 0.6.1 wrote a rounded fraction, such as `1/1` for 0.8 s or `1/2` for 0.6 s. It can't tell these from a real `1/2`, so correct them in the sidecar, or empty the field to take the value from the photo.
- **Logo files:** if you have a `logo-light.svg` or `logo-dark.svg` in `site/content/images/`, the build no longer copies it into your site. No built-in theme showed it. Your originals stay.
- Using a copy of a built-in theme? It keeps working, but doesn't get the changes by itself. For this and for themes of your own, see [For theme authors](#for-theme-authors).

### New theme: Boutique

```yaml
theme: boutique
```

Very large, narrow headlines, calm bands in white, grey and black, and one accent colour, a film-box yellow. With a light and a dark mode, and its font on board. [See the live demo](https://obscura.md/demo/boutique/).

- **The homepage opens with one or two photos** across the whole window.
- **Galleries** set photos in rows of equal height, whatever their shape. Photos are never cropped, except in the blog overview.
- **Photo page and lightbox** show the photo on black, in light mode too.
- **Quotes** are marked line by line, as if with a highlighter, with the source on a label.

More in the [theme's README](themes/boutique/README.md).

**Two photos for the homepage:** `hero_image` now also takes a list of two. Boutique shows both, the other themes the first. See [Hero Image](docs/configuration.md#hero-image).

### In every built-in theme

- **Previous and next photo:** photo pages link to their neighbours in the gallery. Hidden photos and photos in unlisted galleries don't get these links. Posts end with a link to all posts.
- **Pages keep still while photos load.** Photo pages and photos in posts and pages no longer push the text down when they arrive, and neither does Kiezkicker's homepage. Images in plain Markdown (`![…](…)`) still do, because their size isn't known; the [photo shortcode](docs/content-model.md#photo-shortcode) avoids that.
- **Screen readers** announce the lightbox by name, and each photo with its position and description: "Photo 2 of 6: Hemisfèric".
- **Untitled photos are described by place and date:** "Untitled. New York City, USA, 23 August 2026." What the site shows as the title stays the same. See [Image descriptions](docs/content-model.md#image-descriptions).
- **Cmd- or Ctrl-click** on a photo opens its page in a new tab instead of the lightbox.
- **The footer shows the Obscura version** instead of the build time.

### Editorial

- **Photo page:** upright and square photos fit into the window, with title and data beside them on wide screens.
- **Easier to read:** small text is larger and has more contrast, links in texts are underlined, and gallery texts share one column with their title.
- **Easier to use:** larger buttons on phones, visible keyboard focus, and no animations if your system asks for reduced motion.
- **Text marker in dark mode:** underlined text (`<u>`) is now marked in orange instead of brown.
- **Lightbox:** the caption has the same height for every photo and no longer covers it. What doesn't fit is left out; the photo page has it all.

### Kiezkicker

- **Galleries:** prints are held by clear tape or staples, in seven placements and five tilts, so nothing lines up in a column.
- **Lightbox:** the photo lies on the desk around the magazine, light or dark with the page, and the caption is a strip of typed paper that always stays on one line.
- **Photo page:** a wider card for the photo. Labels, data and footer are larger, with more contrast.
- **Reduced motion** is respected.

### Newspaper

- **Lightbox:** the caption has the same height for every photo and no longer covers it, as in Editorial, and the licence is easier to read.

### Photo data

- **WebP photos show their camera, lens, date and exposure.** Until now they were reported as "corrupt EXIF". Found by @Eastern-Dream in #3, thank you!
- **Shutter speeds are right:** for new photos, 0.8 s shows as "0.8s" instead of "1/1s", and for all photos, two seconds as "2s" instead of "2ss".
- **Values the camera didn't know** are left out, instead of showing up as "1/Infinitys" or "f/Infinity". Sidecars that already contain them are read correctly.
- **More camera names without the company name:** "PENTAX K-3" instead of "PENTAX RICOH IMAGING PENTAX K-3", and likewise for Olympus, Casio and Kodak.
- **New setting `read_gps_from_files`:** `true` writes the GPS coordinates from a photo into its new sidecar. It is off by default, because sidecars often end up in a public repository. No built-in theme shows the coordinates. See [GPS Coordinates](docs/configuration.md#gps-coordinates).

### Sidecar editor

- **Photographer:** a new field for photos somebody else took, with suggestions from your other photos. See [Photographer](docs/sidecar-editor.md#photographer).
- **No more lost tags:** with `tags: [1.10, 2024, berlin]`, the editor saw only `berlin`, and adding a tag deleted the others.
- **Only what you edit changes.** A title `007` no longer becomes `7`, and the other fields, their comments and quotes stay as they are. Changing the tags writes the whole list anew, so comments between them are lost.
- **Fields it can't read are locked,** with a note, instead of being overwritten. See [Fields the editor can't read](docs/sidecar-editor.md#fields-the-editor-cant-read).

The site follows the same rules: titles, captions, places, names and tags show [as you typed them](docs/content-model.md#text-numbers-and-tags), and `50mm`, `f/2.8` or `2,8` are understood.

### Fixes

- **RSS feed:** posts without a `summary` are described in plain text, without Markdown and shortcodes. Reported by @macintux in #21, with a first version of the solution. Thank you!
- **Photo shortcodes in code** are only text. Until now, a post that explained the shortcode could stop the build.
- **Recovery** restores gallery layouts and `default_photographer`, and no longer credits photos to the wrong person. For sites that are already online, it finds the default photographer reliably only after a build with 0.7.0.

### For theme authors

To get the changes to a built-in theme, copy it again and carry your own changes over. For themes of your own:

- **Photos in posts, pages and gallery texts** now carry `width` and `height`. If your CSS limits their width, it also needs `height: auto`, or they are distorted. See [Space for photos](docs/theming.md#space-for-photos).
- **Removed:** `photo.exif` (use `photo.metadata`), `has_logo_light` and `has_logo_dark`. Keep a logo in the theme's own `assets/images/`.
- **Generator tag:** add `data-default-photographer` to your `base.html`, so that recovery finds the name. See [Generator tag](docs/theming.md#generator-tag).
- **New filter `photoalt`** for image descriptions: `alt="{{ photo | photoalt }}"`.
- **New variables:** `obscura_version_full` for the footer, `hero_second` for a second photo on the homepage, and `post.excerpt` for the feed.
- **Quotes with a source** have the classes `quote-text`, `quote-dash` and `quote-source`. Without styles for them, they look as before. See [Quotes](docs/theming.md#quotes).
- **Lightbox:** how to give it a name and announce photos is in [Lightbox and screen readers](docs/theming.md#lightbox-and-screen-readers).

### Dependencies

- [ExifReader](https://github.com/mattiasw/ExifReader) replaces `exifr`, which has had no release since 2021 and can't read WebP. The reasons are in [ADR-024](docs/adr/README.md).
- Minor updates within the existing version ranges, among them `unified` 11.0.6.

### Known issue: `npm audit`

Unchanged since 0.4.0: `npm audit` reports 5 high-severity findings in `domutils`, a dependency of `cheerio`, used only by `npm run recover`. Building your site is not affected. The fixed `domutils` doesn't work with the latest `cheerio` (1.2.0), so Obscura will update when `cheerio` does.

## 0.6.1 — 2026-12-29

Masonry galleries no longer jump while photos load: a fix each for Kiezkicker and Editorial.

### Upgrading from 0.6.0

- No new dependencies and no clean build needed: pull, `npm install`, then `npm run build`. Checked on a real site with 319 photos, in all three themes: images and your content are not touched. Apart from the build time and the version number, Editorial's pages change (thumbnail sizes and layout script), and one script in Kiezkicker. Newspaper stays the same.
- Using a copy of Editorial or Kiezkicker in `site/themes/`? It doesn't get these fixes by itself: see [For theme authors](#for-theme-authors).

### Fixes

- **Kiezkicker:** the page no longer jumps while you scroll through a masonry gallery in Firefox or Safari. This came with 0.5.0: each photo that loaded made the script rearrange the whole gallery for a moment.
- **Editorial:** on slow connections, masonry thumbnails no longer change places while photos load. Their size is now known from the start, also on the homepage, tag and location pages.

### For theme authors

To take the fixes over into a copy of a built-in theme:

- **Kiezkicker:** `assets/js/gallery-layout.js`
- **Editorial:** the layout script in `templates/base.html`, and the `width` and `height` of the thumbnails in `gallery.html`, `homepage.html`, `tag.html` and `location.html`. Take over both: the new script needs the sizes.

### Known issue: `npm audit`

Unchanged since 0.4.0: `npm audit` reports 5 high-severity findings in `domutils`, a dependency of `cheerio`, used only by `npm run recover`. Building your site is not affected. The fixed `domutils` doesn't work with the latest `cheerio` (1.2.0), so Obscura will update when `cheerio` does.

## 0.6.0 — 2026-12-28

Better guardrails: typos, broken files and dead menu links no longer pass silently, a failed build keeps your last good site, and `init` and `recover` never overwrite an existing one. Plus galleries you can hide in the sidecar editor, and error messages that name the file and say what to do.

### Upgrading from 0.5.0

- No new dependencies and no clean build needed: pull, `npm install`, then `npm run validate` and `npm run build`. Checked on a real site with 319 photos, in all three themes: apart from the build time and the version number, only the theme's `style.css` changed. Images are taken from the cache, and your content is not touched.
- **A site that built until now can stop with an error**, if it contains a mistake that used to pass silently. `npm run validate` finds both of these:
  - a sidecar that can't be read, for example because of a colon in a title without quotes
  - a photo shortcode for a photo that doesn't exist, or whose name exists in several galleries, in a page, the homepage text or a gallery text. Until now, only posts were checked.
- **`npm run validate` is stricter:** it now also fails on a menu link to a missing page, and on photo files that aren't images. The build already did.
- New warnings may show up on the first build: see [Better guardrails](#better-guardrails).
- `npm run recover` no longer accepts `--force`. Move `site/` away, or recover into another folder.
- The page count is two lower than before, because `feed.xml` and `sitemap.xml` no longer count as pages.
- Using a custom theme? See [For theme authors](#for-theme-authors).

### Better guardrails

**Problems no longer pass silently.** The build, `npm run dev` and `npm run validate` now warn about:

- **Typos in `site.yaml` and `galleries.yaml`:** misspelled settings, unknown values, and menu entries or social links with something missing

  ```
  ⚠ site/config/site.yaml: unknown setting "recent_shot_count" has no effect.
    Did you mean "recent_shots_count"?
  ```

- **A `hero_image`** that no photo has, or that fits several
- **Menu entries** that lead to neither a section nor a page
- **Sidecars without a photo**, usually left behind when a photo was renamed
- **File names of posts and pages** that make awkward or broken addresses, such as `Mein Post.md`, with a better one suggested
- **Pages named like a section**, such as `blog.md`, which replace its overview

A sidecar that can't be read now stops the build. Until now it was treated as if it weren't there: the photo lost its title, tags and license, and a photo hidden with `listed: false` became visible.

**Your site and files are safer.**

- **A failed build keeps the last good site** in `dist/`, so deploying by mistake doesn't take your site offline. There are two exceptions: an error inside a theme's template, and, with `--clean`, a photo that can't be processed. See [`npm run build`](docs/cli.md#npm-run-build).
- **`npm run init` stops** when `site/` already has something in it. Until now it checked only for `site.yaml`, and could overwrite your other files.
- **`npm run recover` never overwrites** an existing site, and refuses options it doesn't know.
- **New setting `allow_config_edits`:** `false` keeps Obscura's tools from changing anything in `site/config/`. See [Protecting Your Configuration](docs/configuration.md#protecting-your-configuration).

### Sidecar editor

- **Hide and show whole galleries:** press **h** in the list of galleries at the start. The editor changes only the gallery's `listed` line in `galleries.yaml`, and makes a backup before the first change. The step-by-step editor has *Hide or show a gallery…*. See [Unlisting galleries](docs/sidecar-editor.md#unlisting-galleries).
- **A clearer list of galleries:** unlisted ones are dimmed and marked `⊘`, hidden photos are counted, and the columns line up, also in narrow windows.
- **Warnings about your configuration** show below the editor when it starts.

### Messages

- **Errors name the file**, with a path from your project folder, and for YAML mistakes in `site.yaml`, `galleries.yaml`, sidecars, posts and pages also the line. A damaged or half-copied photo is named too:

  ```
  ✗ Build failed: Can't read photo site/content/photos/street/half.jpg.
    Reason: VipsJpeg: premature end of JPEG image
    The file may be damaged or only partly copied. Export or copy it again, or take it out of the folder.
  ```

- **Colours:** in a terminal, errors are bold and red, warnings bold and yellow, and the line that says a build or validation went well is green. Files, pipes and `NO_COLOR` get plain text.

### Also new

- **Photo shortcodes work in gallery texts**, the `index.md` of a gallery or of the gallery overview. Until now they appeared there as plain text.
- **`mailto:` and `tel:` links** work in the menu.

### Fixes

- **`npm run dev`** rebuilds once more when files change during a rebuild. Until now it missed them.
- **Recovery** keeps the description of a gallery that also has an `index.md`, always lists the settings it can't restore, and says what its page count means.
- **`.gitignore`** also covers original photos with upper-case extensions (`IMG_1234.JPG`) on Linux.

### Documentation

[Configuration](docs/configuration.md) and [Updating](docs/updating.md) are pages of their own now. New: the [order of photos](docs/content-model.md#photo-order), [GPS data](docs/content-model.md#location-data-gps) and a [template reference](docs/theming.md#template-reference).

### For theme authors

- Gallery texts can now contain photo cards (`.photo-card`). If your theme is a copy of a built-in one, take over the new rules for them from its `style.css`: in Editorial and Kiezkicker for `.gallery-content` and `.gallery-index-content`, in Newspaper for `.np-prose`.
- Recovery reads a gallery's description from `og:description` when the gallery has its own text. Keep that tag in `gallery.html`.
- `gallery.layout` is now `grid`, `masonry` or not set. An unknown value from `galleries.yaml` no longer reaches the template.

### Known issue: `npm audit`

Unchanged since 0.4.0: `npm audit` reports 5 high-severity findings in `domutils`, a dependency of `cheerio`, used only by `npm run recover`. Building your site is not affected. The fixed `domutils` doesn't work with the latest `cheerio` (1.2.0), so Obscura will update when `cheerio` does.

## 0.5.0 — 2026-12-28

Hide single photos, by hand or with the sidecar editor, and give unlisted galleries a page of their own. Plus warnings when photo folders and `galleries.yaml` don't match, build output that follows one style throughout, and fixes for recovery, tablets and `npm run dev`.

### Upgrading from 0.4.2

- No new dependencies and no clean build needed: pull, `npm install`, then `npm run build`. Images are taken from the cache, and your sidecar files are not changed. Checked on a real site with 319 photos: apart from the build time, only the theme's CSS and gallery script changed, plus one new page for its unlisted gallery.
- **An unlisted gallery (`listed: false` in `galleries.yaml`) now gets its own page** at `/photography/<slug>/`. It isn't on the gallery overview or in the sitemap, and nothing links to it, but like the photo pages it is public. As in 0.4.2, its photos are on tag and location pages and in the sitemap, but not among the homepage's recent shots.
- **Only `listed: false` unlists or hides.** Any other value (`"false"` in quotes, `no`, `0`, an empty `listed:`) now makes the build and `npm run validate` warn, and the gallery or photo stays listed. Until now, `listed: 0` in `galleries.yaml` unlisted a gallery without a warning.
- New warnings may show up on the first build: photo folders without an entry in `galleries.yaml`, entries without a folder, and names that differ only in case.
- Using a custom theme? See "For theme authors" below.

### Hidden photos

Write `listed: false` in a photo's sidecar to keep it out of every list: its gallery's grid, cover and count, tag and location pages, the homepage's recent shots, "Picture N of M" and the sitemap. Its page is still built at the usual address, and shortcodes and `hero_image` still find it. Hidden isn't private: the page is public for anyone with the link.

A tag or location that only hidden photos have gets no page, and on photo pages it is shown without a link. All three themes style such tags in their own way.

[Unlisted Galleries and Hidden Photos](docs/content-model.md#unlisted-galleries-and-hidden-photos) compares both in a table.

### Sidecar editor

- **Hide and show photos:** a new Listed field under License (Space, ← or → switch), and **h** in the photo list for several photos in a row. Hidden photos are dimmed and marked `⊘`, and the new filter *hidden photos* (or `--filter hidden`) shows all of them. The step-by-step editor has *Hide photo* / *Show photo*. See [Hidden photos](docs/sidecar-editor.md#hidden-photos).
- **PgUp / PgDn inside a field** go to the same field of the previous / next photo, saving the one you leave.
- **A wider photo list** in wide windows: a third of the width, up to 44 characters. At 80 characters it stays as it was.

### Photo folders and `galleries.yaml`

A gallery needs a folder under `site/content/photos/` and an entry in `galleries.yaml`. When they don't line up, the build and `npm run validate` now say so and carry on:

```
⚠ Folder site/content/photos/berlin/ has 12 photos but no gallery configuration.
  Add an entry to site/config/galleries.yaml (slug: berlin) for the gallery to build.
```

The same goes for an entry without a folder, and for a folder whose name differs from its slug only in case, which works on macOS and Windows but builds an empty gallery on Linux.

### Build output

- Every message has a symbol: `⚠` warning, `ℹ` notice, `→` status, `✗` error. A warning says what to do on an indented second line and stands apart from the rest. `npm run build`, `npm run dev`, `npm run validate`, `npm run sidecar -- --build` and `npm run recover` all print this way.
- `npm run dev` shows the same warnings as the build, on the first build and on every rebuild.
- `npm run validate` lists EXIF problems with paths from your project folder.

### Recovery

- Restores hidden photos with `listed: false`, as long as a photo shortcode shows them or they are the `hero_image`. An ordinary link isn't enough. Others can't be found, and the report says so.
- Restores unlisted galleries from their own page, with title, description and text. For sites built before 0.5.0 it falls back to a title made from the slug.
- Recognises Mastodon, Bluesky and Pixelfed links on any server, not only on a few known domains, and restores the gallery overview's own text (`site/content/photos/index.md`).

### Starter site

`npm run init` copies a `site.yaml` and `galleries.yaml` that explain every setting in comments, including when to put quotes around titles. The `hero_image` example now points to a photo that exists.

### Fixes

- **Tablets:** in Editorial and Kiezkicker, the photo page's info card sits under the title and caption on tablets in portrait, instead of squeezing into a narrow column beside the photo.
- **Kiezkicker:** a masonry gallery follows the new number of columns after you rotate a tablet, without a reload.
- **`npm run dev`** stops right away with a clear message when its port is taken, for example by another `npm run dev`, instead of building and then crashing.

### For theme authors

- `gallery.photos` holds only the photos a gallery shows, so lists built from it leave hidden photos out without changes. Hidden photos are in `gallery.hiddenPhotos`, and on a hidden photo's page `photo.metadata.listed` is `false`.
- `gallery.html` is now also rendered for unlisted galleries. `galleries` still holds only the listed ones, so an unlisted gallery has no position in it: a template that looks up the current gallery there (as Newspaper does for its page numbers and previous/next) must handle finding none.
- New template variable `location_page_slugs`, next to `tag_page_slugs`: link a tag or location only when its page exists.
- Two new recovery hooks: `data-listed="false"` on `.photo-detail` of a hidden photo's page, and the class `gallery-index-content` around the gallery overview's own text. The theme contract checks both. See [Theming](docs/theming.md).

### Dependencies

- Minor updates within the existing version ranges: `@clack/prompts` 1.9.1 and `nunjucks` 3.2.5.

### Known issue: `npm audit`

Unchanged since 0.4.0: `npm audit` reports 5 high-severity findings in `domutils`, a dependency of `cheerio`, used only by `npm run recover`. Building your site is not affected. A fixed `domutils` exists now, but it doesn't work with the `cheerio` release out today (tested: recovery fails), so Obscura will update when `cheerio` does.

## 0.4.2 — 2026-12-26

A richer example site, a "made with Obscura" social link, and fixes that make the first build and your posts less fussy: EXIF warnings respect your sidecars, shortcodes take file names, and odd sidecar values no longer break the build.

### Upgrading from 0.4.1

- No new dependencies and no clean build needed: pull, `npm install`, then `npm run build`. Images are taken from the cache, and your sidecar files are not changed.
- The number of photos with incomplete EXIF data may change. Photos whose sidecar fills in the missing camera, lens or date are no longer counted; a placeholder date in the file (`0000:00:00`, 1970-01-01) now counts as missing.
- `photographer: " "` (only spaces) in a sidecar no longer hides the default photographer. To hide the photographer, leave it out of `photo_display_fields` and `lightbox_display_fields`.

### EXIF warnings respect your sidecars

The build tip "fill in the missing fields in the corresponding sidecar YAML files" now works: a photo is listed only when camera, lens or date is missing from both the file and its sidecar. Typical case: fixed-lens cameras that write no lens into their files, with `lens:` filled in the sidecar. `npm run validate` follows the same rule. See [CLI](docs/cli.md).

### Shortcodes take file names

A photo shortcode no longer needs the photo's slug. The file name as it is in your folder works too, in any case and with or without the extension:

```
{{< photo "usa/LIMG_8634.jpg" >}}   same photo as   {{< photo "usa/limg-8634" >}}
```

The same goes for `hero_image` in `site.yaml`. A photo that doesn't exist, or a bare name found in two galleries, still fails the build. See [Photo shortcode](docs/content-model.md#photo-shortcode).

### "Made with Obscura" social link

New social link platform `obscura`, shown with the Obscura mark in all three themes. It is a credit, not your profile: it has no `rel="me"`, and screen readers announce it as "Made with Obscura".

```yaml
social_links:
  - platform: obscura
    url: https://obscura.md
```

`npm run recover` recognises links to obscura.md and restores them as this platform. See [Social links](docs/content-model.md#site-configuration--social-links).

### A richer example site

`npm run init` now starts you off with more to look at: a second gallery (`usa`, eight photos), captions for every photo, three short posts, and links to Obscura on GitHub and [obscura.md](https://obscura.md) in the footer. A fresh `npm run init && npm run build` shows no warnings. The example photos are all rights reserved: see [PHOTOS-LICENSE.md](examples/default-site/PHOTOS-LICENSE.md).

### Fixes

- A number for `camera` or `lens` in a sidecar (`lens: 50`) no longer crashes the build; it is shown as written, like titles and tags. The same goes for `shutter_speed` and `license`. Values of only spaces count as empty.
- Shortcodes with names that Markdown escapes (`Black & White.jpg`) render their photo card.

### For theme authors

- Social links can now have the platform `obscura`. A theme that overrides `partials/social-icons.html` needs an icon for it, or shows an empty link. The built-in themes leave `rel="me"` off this link.

### Dependencies

- Minor updates within the existing version ranges, among them `yaml` 2.9, `prettier` 3.10 and `@clack/prompts` 1.9.

### Known issue: `npm audit`

Unchanged since 0.4.0: `npm audit` reports 5 high-severity findings in `domutils`, a dependency of `cheerio`, used only by `npm run recover`. Building your site is not affected. Obscura will update as soon as the upstream fix is released.

## 0.4.1 — 2026-12-26

**Obscura has a homepage: [obscura.md](https://obscura.md).** What Obscura is, how to get started and what it can do, all in one place.

This release is small: a quieter build, a clear message when dependencies are missing, file names in the sidecar editor, and fixes for the Newspaper and Editorial themes.

### Upgrading from 0.4.0

- No new dependencies and no clean build needed: pull, then `npm run build`. Images are taken from the cache, and your sidecar files are not changed.

### Quieter build output

`npm run build` no longer lists every photo with incomplete EXIF data. One line says how many there are:

```
⚠ 91 photos with incomplete EXIF data (missing camera, lens or date).
  List them with: `npm run build -- --with-warnings`.
```

`npm run build -- --with-warnings` lists them, with what each one lacks. See [CLI](docs/cli.md).

### Missing dependencies

Every npm script now checks first that all dependencies are installed. Forgot `npm install` after an update? Instead of dozens of TypeScript errors, you get one line that names the missing packages and tells you what to do:

```
✗ Some dependencies are missing (ink, react) — run `npm install` first.
```

### File names in the sidecar editor

Photos without a title show their file name in the list, and **n** switches the whole list between titles and file names. Handy when many photos share a title such as "Untitled", or to find a particular file. See [File names](docs/sidecar-editor.md#file-names).

### Fixes

- **Newspaper:** on blog posts, wide photos no longer run into the facts column at some window widths.
- **Newspaper:** tags used only by blog posts no longer link to a tag page that doesn't exist (tag pages are built from photo tags).
- **Editorial:** pages without a photo grid no longer cause a script error in the browser console.

### For theme authors

- New template global `tag_page_slugs`: the slugs of all tags that have a tag page. Link a post tag only when `(tag | slugifytag) in tag_page_slugs`. See [Theming](docs/theming.md).

### Known issue: `npm audit`

Unchanged since 0.4.0: `npm audit` reports 5 high-severity findings in `domutils`, a dependency of `cheerio`, used only by `npm run recover`. Obscura will update as soon as the upstream fix is released.

## 0.4.0 — 2026-12-23

A new sidecar editor: full-screen, with a preview of each photo, autosave and undo, and ways to find what's still missing. Plus live progress for `npm run build` and shorter camera names.

### Upgrading from 0.3.2

- Run `npm ci` (or `npm install`) after pulling: the new editor brings new dependencies (Ink and React, for the terminal only; nothing changes in your site).
- No clean build needed. A normal `npm run build` is enough: images are taken from the cache, and your sidecar files are not changed.
- Prefer the old prompt-by-prompt style? `npm run sidecar -- --plain` gives you a step-by-step editor in the same style, now with back and forth, jump and undo.

### New sidecar editor

`npm run sidecar` is now a full-screen editor: a list of your photos on the left; the photo, its EXIF data and all fields on the right. Move freely between photos, forwards and back, and edit any field directly. The new [Sidecar Editor guide](docs/sidecar-editor.md) explains the screen and every key.

- **Real photo previews** in Ghostty, Kitty, iTerm2 and WezTerm, coloured blocks elsewhere (such as Apple's Terminal), always in the right proportions.
- **Saves as you go**, when you leave a photo, and `u` undoes, as often as you need. Fields can now be cleared, and any tag removed: ← selects it, Backspace removes it.
- **Suggestions** for location and tags from all your photos, in the spelling they already use, so `berlin` doesn't become a second `Berlin`. Tags are saved lowercase.
- **Find the work:** the gallery question shows how many photos each gallery has and how many are incomplete; `f` filters the list to incomplete photos or those missing one field, with a count; `s` sorts it by file name, photo date (newest or oldest first) or title; `--gallery` and `--filter` (e.g. `--filter incomplete`) start there directly.
- **For series:** the previous photo's location comes first, and `p` copies location and tags from the previous photo.
- **`npm run sidecar -- --build`** builds the site, opens the editor, and rebuilds when you quit if anything changed. One command for a new batch of photos.
- **Works everywhere:** on small or basic terminals, or with `--plain`, the editor asks one question at a time, but can still go back and forth. Options `--gallery`, `--filter` and `--preview` skip the questions at the start.

### Build progress

In a terminal, `npm run build` now shows each step with its duration and a progress bar while photos are processed, so a long clean build no longer looks stuck. In CI, when piped and with `TERM=dumb`, the output is the same as before.

### Shorter camera names

Some cameras write their maker's company name into EXIF, which gave camera names like "LEICA CAMERA AG LEICA Q2" or "RICOH IMAGING COMPANY, LTD. RICOH GR III". They now read "LEICA Q2" and "RICOH GR III", also for Nikon, Olympus, Pentax and OM System cameras. Only what is shown changes: sidecars, old and new, keep the camera's own text. Lens focal lengths written as "58.0 mm" now read "58 mm". See [Camera and lens names](docs/content-model.md#camera-and-lens-names).

### Known issue: `npm audit`

`npm audit` reports 5 high-severity findings in `domutils`, a dependency of `cheerio`. Only `npm run recover` uses it, to read the HTML of a site you recover (and the test suite, on pages it built itself); building, the dev server and the sidecar editor don't. A crafted page could make `recover` use a lot of CPU or stop with an error. The fix needs new releases of `cheerio-select` and `cheerio`, which are in progress upstream; Obscura will update as soon as they are out.

## 0.3.2 — 2026-12-21

A third built-in theme, Newspaper, and a site language for `<html lang>` and the feed. Plus a round of fixes: a security fix on photo pages, two things that stopped the build, long words on phones, and a clean `npm audit`.

### Upgrading from 0.3.1

- **Update as usual:** `git pull && npm install`, then `npm run build`. Don't skip `npm install` this time: dependency versions changed.
- **A normal build is enough,** no clean build needed. No processed image is regenerated: checked on a 320-photo site, upgraded from 0.3.0 and from 0.3.1, where all 1,598 image files stayed as they were.
- **What changes in your pages:** the theme's CSS (long words), and on photo pages whose title or caption contains `<`, `>` or `&`, the structured data now writes these as `\u003c` and so on. The text stays the same. In Editorial nothing else changes; Kiezkicker also gets the bigger "NEU!" sticker.
- **If you have a custom theme** in `site/themes/` whose `photo.html` was copied from a built-in theme: replace `| dump | safe` with `| jsonscript` there (see Security below).
- **Optional:** set `language` in `site/config/site.yaml` if your site isn't in English, or try `theme: newspaper`.

### Security

- **Security: photo text stays inside the photo page's structured data.** Every theme writes the photo's title, caption and licence into a JSON-LD script on the photo page. A caption containing `</script>` closed that script early, and the rest of the caption became live HTML. All three themes now write these values with a new `jsonscript` filter that escapes them for a script.

### New theme: Newspaper

- **Newspaper, a third built-in theme:** a classical broadsheet with warm newsprint, press ink, double rules and a press-red accent; its dark mode is the Late Edition. Set `theme: newspaper` in `site/config/site.yaml`. The front page has a masthead and the hero photo as lead story, the journal and posts get newspaper typography (drop caps, epigraphs, pull quotes, reading time), and galleries, tags and places are printed as picture spreads: blocks of six photos, numbered through the gallery, with a captions block under each. Pages work without photo titles: captions fall back to place and date. Fonts (Fraunces, JetBrains Mono) ship with the theme. See the [theming guide](docs/theming.md#newspaper).

### Site language

- **Site language:** a new optional `language` in `site/config/site.yaml` (`en`, `de`, `de-CH`, …). Every page declares it in `<html lang>` and the RSS feed in `<language>`, so browsers hyphenate and screen readers pronounce your text in the right language. Until now every site declared English. Without the setting, pages come out exactly as before, and each build says it falls back to `en`. A malformed tag such as `de_DE` stops the build with a hint to the right form, and so does a language that doesn't exist, such as `xx` or `de-XX`. `npm run recover` restores the setting. Theme labels and the month names in dates stay English. See the [content model reference](docs/content-model.md#site-configuration).

### Fixes

- **A year as tag or title no longer stops the build:** YAML reads `tags: [2024]` or `title: 1984` as numbers, which crashed the build. Titles, captions, places, photographers and tags are now always read as text.
- **`Thumbs.db`, `desktop.ini` and other non-image files in a gallery folder no longer stop the build.** Only image formats Obscura can't read (HEIC, AVIF, GIF, Photoshop files, camera RAW) still fail it with a hint to export; everything else, like Lightroom's `.xmp` files, is ignored.
- **Long titles and long words fit on phones:** with long titles, long German compound words, long tags or long URLs, pages in Editorial and Kiezkicker no longer stick out sideways or get cut off. Long words hyphenate in headings (with the site language) and break only where nothing else fits; photo pages, posts and Kiezkicker's table of contents shrink with them. Normal content looks as before.
- **Kiezkicker:** the "NEU!" sticker on the front page is bigger and stuck over the cover photo's top-right corner, like a sticker on a magazine cover.

### Dependencies

- **Dependencies: `npm audit` is clean again.** `npm run recover` reads HTML with cheerio, whose parser libraries had published advisories (`parse5`: a crafted page could make it hang; `css-what`: three issues with crafted selectors). Cheerio's latest release doesn't use the fixed versions yet, so Obscura makes npm install them under it until it does.

### For theme authors

- **For theme authors:** write values into a `<script>` element with `{{ value | jsonscript }}` instead of `{{ value | dump | safe }}`; see "Text inside a script" in `docs/theming.md`.
- **For theme authors:** `site.language` is always set; a theme writes it into `<html lang>` and the feed. The theme contract checks this for every built-in theme (see [Language](docs/theming.md#language) in the theming guide).
- **For theme authors:** `gallery.html` now also gets `galleries`, the listed galleries in their order, e.g. to link the previous and next gallery.
- **For theme authors:** every built-in theme is one self-contained folder with its own `README.md` and its own tests in `tests/`, next to its templates and assets ([ADR-020](docs/adr/ADR-020-self-contained-themes.md)). A new theme is checked by the shared theme tests without writing a test; what holds for one theme alone stays in its folder.

## 0.3.1 — 2026-12-20

The first theme beyond Editorial, and the proof that Obscura's theming works: a theme is a folder of templates and CSS. Every built-in theme passes the same shared checks, and adds its own tests for its look. The build itself only gained a few template variables for it.

### Upgrading from 0.3.0

- **Nothing to do.** Existing sites build exactly as before: Editorial's output is unchanged apart from the build timestamp.
- **To try the new theme,** set `theme: kiezkicker` in `site/config/site.yaml` and run `npm run build`. A normal build is enough, no clean build needed: it writes every page and the theme's CSS and scripts fresh, and reuses the processed images, which don't depend on the theme. Switching back works the same way (see [Switching Themes](docs/theming.md#switching-themes)).

### New theme: Kiezkicker

- **A second built-in theme**, `theme: kiezkicker`: a 90s fanzine from the Kiez, laid out as one magazine sheet on wide screens, with the homepage as a zine cover, pasted-in thumbnails with label-maker captions, a typed index card for photo metadata, tag stickers, sticker walls for tags and locations, and a "Flutlicht" dark mode. The blog reads like the contents page of an issue, with the newest post as lead story. Photos in posts and pages are prints taped onto the page. Photos are never filtered. See [the theming guide](docs/theming.md#kiezkicker).
- **Made for phones too:** below 768px the zine gets quieter. Galleries become two-column contact sheets edged like 35mm film, the cover photo runs full width with a centred typed caption, the photo page shows the photo and a plain list of its data, and the lightbox caption is just the title and a link to the photo page. The menu opens as a ransom note on frosted paper, with the ⚽ for Flutlicht one tap away beside it. The theme works from 320px wide.
- **For theme authors:** three new template variables, `galleries` (the listed galleries, on the homepage), `build_month` (`MM/YYYY`, on every page) and `post_photos` (each post's first embedded photo, on the blog index), and a `graphemes` filter that splits text into characters without breaking emoji or accents. The theming guide now lists every required template and the rules every theme must follow: responsive down to 320px, the generator tag, the hooks `npm run recover` relies on, no third-party requests and relative URLs in CSS.
- **Tests, shared and theme-specific:**
  - *Shared:* every built-in theme, found through its `manifest.yaml`, runs through the theme contract and the `npm run recover` round trip, so a new theme gets these checks without writing a test. The contract checks that all required templates exist and the build succeeds, that every URL in the sitemap renders, that every page has the generator and viewport tags, that no requests go to third parties, that asset URLs in the CSS are relative, and that the hooks recovery relies on are on every page type.
  - *Theme-specific:* Kiezkicker has 79 tests of its own for its look and behaviour: the phone layout, the contact sheets, the burger menu, the lightbox caption and the masonry layout script. Editorial's look is covered by the core tests, which build with the default theme. The [theming guide](docs/theming.md#rules-every-theme-must-follow) explains both.

### Smaller changes

- **Example site:** the title is now just "Obscura", with "A Static Site Generator for Photographers only" as the subtitle, so new sites start with both fields in use. Existing sites are not affected.
- **Documentation:** [CONTRIBUTING.md](CONTRIBUTING.md) now describes the short-lived branch workflow, the optional [beans](https://github.com/hmans/beans) tickets in `.beans/`, and how to use AI coding agents.

## 0.3.0 — 2026-12-11

### Upgrading from 0.2.x

- **Node.js 22 or later** is required.
- **The first build re-encodes every image once.** Image files are now named after the photo's slug, so the image cache starts over. Expect a few minutes for a few hundred photos; later builds are cached again. The old image files are removed from `dist/` automatically.
- **Some URLs change:**
  - pages for photos, tags and locations whose names contain umlauts or accents (`/tags/kln/` → `/tags/koeln/`);
  - image files whose source name has upper-case letters, underscores, spaces or accents (`IMG_1234-800w.webp` → `img-1234-800w.webp`).

  External links to the old addresses break, including images that social networks or other sites linked directly.
- **Old photo slugs in shortcodes and `hero_image`** keep working but print a warning with the new slug to use.
- **If your site was built far from UTC** (e.g. in the Americas), check the dates in sidecars generated before this release; they may be off by one day.
- **Custom themes:** `isodate` now returns a date without time; use the new `rfc822` filter for RSS `<pubDate>`.
- **`dist/assets/images/` now belongs to the build.** Don't put your own files there.

### Site recovery: `npm run recover`

Lost your local project but the site is still online? `npm run recover -- https://your-site.example` rebuilds a working project from the deployed site: `site.yaml` and `galleries.yaml` (including unlisted galleries, navigation, subtitle and hero image), every photo's sidecar, blog posts and pages (with photo shortcodes restored), and the largest available version of each image. A `recovery-report.md` lists everything that couldn't be recovered, such as EXIF data that was never published. See the [CLI reference](docs/cli.md) and [ADR-015](docs/adr/ADR-015-generator-meta-marker.md).

To make this possible, every page's `<meta name="generator">` tag now also carries the theme and Obscura version (`data-theme`, `data-version`), and templates can use the new `obscura_version` global. Sites built with older versions are recovered with sensible defaults.

### Incremental builds remove images of deleted, renamed and moved photos

`npm run build` used to keep every image it had ever generated in `dist/assets/images/`: images of deleted, renamed or moved photos, and of galleries removed from `galleries.yaml`, stayed there and were deployed again, even with `rsync --delete`. A deleted photo stayed publicly reachable at its old image URL.

- **Fixed:** each build now deletes every file in `dist/assets/images/` that no current photo (or logo) produces, and removes empty folders. Unchanged photos are still served from the cache.
- **Fixed:** the image cache manifest (`.cache/image-cache.json`) no longer keeps entries for photos that no longer exist.
- Every removal is listed in the build output, grouped by photo:
  ```
  Removed 5 image files no longer used by any photo:
    - assets/images/sample/sample-06-{400w,800w,1200w,2048w,thumb}.webp
  ```
- **Fixed (macOS, Windows):** image files are always written under their exact name. On case-insensitive file systems, an older file whose name differed only in case (`L1005559-400w.webp` from before the slug change, now `l1005559-400w.webp`) kept its old spelling: the cleanup then deleted the image the build had just written, and on a case-sensitive web server the old spelling would have returned 404. A file that only matches in a different case is no longer accepted as cached either.
- **Faster after naming changes:** when only the file naming rules change, cached images are renamed instead of re-encoded (`Image cache: renamed the images of 27 photos to the current naming scheme (no re-encoding)`). This doesn't help with the slug change above, which still re-encodes every photo once.
- **Note:** `dist/assets/images/` now belongs entirely to the build. Files you put there by hand are removed; put your own images in `site/content/` and reference them from there.

### Readable URLs for names with umlauts, accents and other scripts

Photo filenames, tags and locations now become readable URLs ([ADR-019](docs/adr/ADR-019-slugs.md), [How Names Become URLs](docs/content-model.md#how-names-become-urls)). Thanks to @macintux for reporting the filename problem (#4) and for the dev-server fix this includes.

- **Fixed:** umlauts and accents were deleted from URLs (`Köln` → `kln`, `Straße` → `strae`). They are now transliterated: `koeln`, `strasse`, `creme-brulee`.
- **Fixed:** tags and locations in non-Latin scripts produced an empty URL (`/tags//`). They are now kept: `/tags/東京/`.
- **Fixed:** tags or locations that end up with the same URL (`black & white` / `black-white`) overwrote each other's page. They now share one page, and the build warns about it.
- **Fixed:** filenames with spaces or commas broke responsive images and returned 404 in `npm run dev` (#4). Image files are now named after the photo's slug (`koeln-dom-2024-800w.webp`), and the dev server decodes request paths.
- **Changed — URLs move:** tag, location and photo pages whose names contain umlauts or accents get new URLs (`/tags/kln/` → `/tags/koeln/`); external links to the old URLs break. All images are regenerated once with the new file names; the next build removes the old ones (see below).
- **Deprecated:** shortcodes and `hero_image` that use an old photo slug (`{{< photo "kln-dom" >}}`) still work, but the build warns and names the new slug. Update them; the old slugs will stop working in a future version.

### Dates no longer depend on the build machine's timezone

Photo and blog post dates are now shown exactly as written, wherever the site is built ([ADR-017](docs/adr/ADR-017-content-dates.md)). Thanks to @macintux for reporting this and for the fixes in PR #5 and #6, which this builds on.

- **Fixed:** built west of UTC (e.g. in the Americas), every photo and blog post date was shown one day early: `date: 2024-06-15` appeared as "14 June 2024".
- **Fixed:** sidecars generated from EXIF could get the wrong day: an evening photo got the next day west of UTC, a photo taken just after midnight got the previous day east of UTC. EXIF dates are now read as the camera's text, with no timezone conversion.
- **Fixed:** the "1 January 1970 means no date" placeholder was not recognised west of UTC.
- **Fixed:** the RSS feed's `<pubDate>` was ISO 8601, which is not valid RSS 2.0. It now uses the RFC 822 format (`Thu, 20 Jun 2024 00:00:00 GMT`).
- **Changed:** the `isodate` template filter now returns a calendar date (`2024-06-15`) instead of a UTC timestamp (`2024-06-15T00:00:00.000Z`). Custom themes using `isodate` for an RSS `<pubDate>` should switch to the new `rfc822` filter.
- **Check your sidecars:** sidecars generated by 0.2.1 or older may already contain a shifted date if your site was built far from UTC. Obscura can't detect this; correct the date, or clear it to re-read EXIF on the next build. See [Dates](docs/content-model.md#dates).

### Node.js 22 or later, and CI on pull requests

Obscura now requires Node.js 22 or later (Node 20 reached end-of-life in April 2026). GitHub Actions runs typecheck, lint, format check, and tests on Node 22, 24, and 26 for every pull request and push to `main`.

### EXIF data is read again on current Node.js

Newly added photos got empty sidecars: on current Node.js versions, every EXIF read failed and was reported as "corrupt EXIF", because exifr's file reader is incompatible with newer Node.js (and exifr is no longer maintained). Obscura now reads the file itself and hands exifr the bytes. Sites whose sidecars already existed were unaffected, since sidecars take precedence over EXIF.

### Optional subtitle

A new `subtitle` setting in `site.yaml` is shown below the title in the homepage hero, and as "Title - Subtitle" in the navigation bar and browser title:

```yaml
subtitle: "Landscapes & Portraits"
```

### Smaller changes

- **Glass.photo** is now available as a social link type. Thanks to @mrowe (#2).
- **Theme:** the text marker is subtler in dark mode (accent colour, no glow), and the photographer now joins the other details on the lightbox info line.
- **Documentation:** a complete site configuration reference, and [CONTRIBUTING.md](CONTRIBUTING.md) for contributors.
- **Security:** all dependencies updated to fixed versions within their allowed ranges, including sharp 0.35.6 (vulnerabilities in its bundled libheif and librsvg) and fixes in cross-spawn, undici, vite, vitest, postcss, brace-expansion, picomatch, yaml and nanoid. Four moderate findings remain in cheerio's CSS selector packages, which only `npm run recover` uses to read HTML; no fixed version exists yet.

### Image variants: longest-side cap and better use of source resolution

Image variant generation now caps output and stops throwing away resolution.

A new optional setting controls the maximum size of any generated variant:

```yaml
images:
  max_dimension: 2400   # default
```

It caps the **longest side** — width for landscape photos, height for
portraits — so orientations get a comparable pixel budget. A 6000x4000 original
becomes 2400x1600; a 4000x6000 portrait becomes 1600x2400. Sources already
within the cap are never enlarged.

**What changed in practice:**

- **Large originals are now bounded.** Previously a source wider than every
  breakpoint was emitted at its native size with no resize at all, so a 6000px
  original produced a 6000px WebP. Panoramas were the worst case: a 2400x7200
  source emitted 2400x7200 (17.3 MP), and now emits 800x2400 (1.9 MP).
- **Mid-size sources keep their detail.** A 2048x1365 photo used to be capped at
  the 1200px breakpoint — only 600 CSS px on a 2x display. It now also gets a
  2048w variant.
- **Portraits get a full srcset.** Breakpoints are matched on width, so a
  683x2048 portrait previously produced a *single* 400w variant despite having
  2048px of vertical detail. It now gets 400w and 683w.
- **Small photos render again.** A source narrower than the smallest breakpoint
  produced no variants at all and was silently omitted from the page — no
  warning, no build error. Such photos now get one native-size variant and
  render, with a build warning noting the low resolution.

**Upgrading:** the change invalidates the image cache automatically, so your
next `npm run build` re-processes photos and picks up the new variants. Oversized
files written by an earlier build are removed by the next build, since
incremental builds now delete images no current photo produces.

Sites whose originals are all 2400px or smaller on the longest side see no
change to their output.

## 0.2.1 — 2026-03-28

### Photographer field

Photos now carry a **photographer** metadata field. It is populated in this order:

1. **Per-photo sidecar** — set `photographer: Name` in the photo's YAML sidecar to override everything else.
2. **EXIF Artist tag** — when a sidecar doesn't specify a photographer, the EXIF Artist field embedded in the image is used automatically.
3. **Site-wide default** — set `default_photographer: Name` in `site/config/site.yaml` as a fallback for all photos.

If none of the above are present, the field is left empty and hidden from the UI.

The photographer appears on the photo detail page by default. In the lightbox it is hidden by default but can be enabled via `lightbox_display_fields`.

### Exclusion syntax for display fields

`photo_display_fields` and `lightbox_display_fields` now support an exclusion mode. Instead of listing every field you want, prefix fields with `-` to exclude them from the full set:

```yaml
# Show everything except photographer
lightbox_display_fields: [-photographer]
```

Inclusions and exclusions cannot be mixed in the same list.

## 0.2.0 — 2026-03-21

### Breaking: `site/` directory for user content

All user-owned content now lives under a dedicated `site/` directory, cleanly separating your data from Obscura's source code. This means upstream updates (`git pull`) will never conflict with your content or custom themes.

**What moved:**

| Before | After |
|--------|-------|
| `config/site.yaml` | `site/config/site.yaml` |
| `config/galleries.yaml` | `site/config/galleries.yaml` |
| `content/photos/` | `site/content/photos/` |
| `content/posts/` | `site/content/posts/` |
| `content/pages/` | `site/content/pages/` |

**Migrating:** Run `npm run migrate` to move your files automatically. The build will detect the old layout and prompt you.

**New users:** `npm run init` now scaffolds into `site/` directly.

### Custom themes support

User themes now live in `site/themes/` and take priority over built-in themes in `themes/`. To customise a built-in theme:

```bash
cp -r themes/editorial site/themes/editorial
# Edit site/themes/editorial/ freely
```

Your custom themes are invisible to upstream updates — no more merge conflicts when pulling theme improvements.

See [ADR-014](docs/adr/ADR-014-site-directory.md) for the full rationale.
