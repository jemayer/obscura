# CLI Reference

## Commands

### `npm run init`

Copies the example site into `site/`: configuration, sample galleries, posts and pages. If `site/` already has something in it, it stops without changing anything: move `site/` away to start with the example site, or keep it and add what is missing yourself.

### `npm run build`

Runs the build pipeline with incremental image caching:

1. Loads configuration (`site/config/site.yaml`, `site/config/galleries.yaml`) and the theme
2. Validates image formats
3. Generates sidecar YAML for photos without them
4. Reads EXIF data and merges with sidecars
5. Loads gallery texts and blog posts, and checks their photo shortcodes
6. Loads pages and the homepage text, and checks theirs, and the `page:` links in the menu
7. Processes images (resize, WebP conversion, thumbnails) — **skips unchanged photos via cache**
8. Removes images in `dist/assets/images/` that no current photo produces (deleted, renamed or moved photos, removed galleries) and lists them
9. Renders all templates
10. Generates RSS feed and sitemap

In a terminal, the build shows its progress live: each step with its duration, and a progress bar while photos are processed. When the output goes to a file or another program (CI, `| tee`), or the terminal can't move the cursor (`TERM=dumb`, e.g. Emacs' shell), it prints the plain lines shown below.

Output goes to `dist/`. The image cache manifest is stored in `.cache/image-cache.json` and persists across builds. Previously processed images in `dist/assets/images/` are preserved, so only new or modified photos are re-processed. Images that no current photo produces are deleted, so `dist/` only ever contains what the site uses:

```
→ Image cache: 27/28 photos skipped (unchanged)
→ Removed 5 image files no longer used by any photo:
  - assets/images/sample/sample-06-{400w,800w,1200w,2048w,thumb}.webp
```

`dist/assets/images/` belongs entirely to the build: don't put files there by hand.

**On success (cached):**

```
Obscura — building site…

→ Image cache: 28/28 photos skipped (unchanged)

✓ Built 42 pages, 28 photos in 210ms
```

The pages are all the HTML pages in `dist/`: your own pages and blog posts, and one for each photo, gallery, tag and location, plus the overviews, the homepage and the 404 page.

**With warnings:** photos with incomplete EXIF data (no camera, lens or date, neither in the file nor in its sidecar) are summed up in two short lines, so the output stays short even when many photos lack a lens entry:

```
Obscura — building site…

→ Image cache: 28/28 photos skipped (unchanged)

⚠ 3 photos with incomplete EXIF data (missing camera, lens or date).
  List them with: `npm run build -- --with-warnings`.

✓ Built 42 pages, 28 photos in 210ms
```

Other warnings (settings in [`site.yaml`](configuration.md#all-settings) and [`galleries.yaml`](content-model.md#gallery-configuration) that have no effect, such as a misspelled name, menu links that lead nowhere, a [`hero_image`](configuration.md#hero-image) that no photo has, two tag spellings that share a URL, outdated photo addresses, image settings, photo folders that don't match `galleries.yaml`, sidecars without a photo, [file names of posts and pages](content-model.md#file-names-of-posts-and-pages) that make awkward addresses, [pages named like a section](content-model.md#pages), a `listed` in a sidecar or `galleries.yaml` that isn't `true` or `false`, other [sidecar values that can't be read](content-model.md#text-numbers-and-tags)) are rare and each needs fixing, so they are always shown in full. Every warning starts with `⚠`, says what to do on its second line, and is set apart by an empty line:

```
⚠ Tags "black & white" and "black-white" have the same URL and are shown on one page.
  Use one spelling if they are meant to be the same; otherwise rename one.
```

**`--with-warnings`** lists every photo with incomplete EXIF data and what it lacks:

```
⚠ Missing or corrupt EXIF data in 3 photos:
  - site/content/photos/mono/old-scan.jpg (no date, no camera info)
  - site/content/photos/street/phone-snap.jpg (no lens info)
  - site/content/photos/street/screenshot.png (no EXIF data)
  Tip: fill in the missing fields in the corresponding sidecar YAML files.

✓ Built 42 pages, 28 photos in 1234ms
```

A file whose EXIF data can't be read at all is listed as `corrupt EXIF`. A photo drops off the list once its sidecar fills the missing fields, for example `lens:` for a camera that writes no lens into its files.

`npm run validate` always shows the full list.

**On error** (hard errors abort the build):

```
✗ Build failed: Unsupported image format: site/content/photos/mono/sketch.psd. Please export to JPEG, PNG, TIFF, or WebP.
```

In a terminal, errors are bold and red and warnings bold and yellow, in every command; the line that says a build or validation went well is green. In files, pipes and CI logs, or with the environment variable `NO_COLOR` set, they have no colour codes.

Most errors, such as a wrong photo shortcode, an unsupported image or a missing page in the menu, are found before the pages in `dist/` are replaced: the last good site stays there, and `npm run dev` keeps showing it. Two can still leave `dist/` incomplete: an error in a custom theme's template, and, with `--clean`, a photo that can't be processed. So deploy only after a successful build: [`npm run build && …`](deployment.md#the-one-thing-to-know-first).

### `npm run build:clean`

Same as `npm run build`, but wipes `dist/` and `.cache/` entirely, once your content has passed the checks. All images are re-processed from scratch. Use this when you suspect cache inconsistencies or want a guaranteed-fresh output.

```
Obscura — clean build…

✓ Built 42 pages, 28 photos in 12800ms
```

You can also pass the flag directly: `npm run build -- --clean`.

### `npm run dev`

Starts a local development server with file watching:

- Builds the site (with image caching)
- Serves `dist/` at http://localhost:3000
- Watches `site/content/`, `site/config/`, `site/themes/`, and `themes/` for changes
- Rebuilds automatically on file changes; changes during a rebuild are combined into one more right after it

Press `Ctrl+C` to stop.

If port 3000 is already taken, usually by a `npm run dev` still running in another terminal, it stops right away, before building, and says so. Use the server that is already running, or stop it first.

### `npm run dev:clean`

Same as `npm run dev`, but the initial build wipes `dist/` and `.cache/` for a clean start. Subsequent watch-triggered rebuilds use caching normally.

You can also pass the flag directly: `npm run dev -- --clean`.

### `npm run sidecar`

Terminal editor for the metadata in your sidecar YAML files (title, location, caption, tags, photographer, license, and whether a photo is hidden), with a preview of each photo, suggestions from your other photos, automatic saving and undo. A full-screen editor on terminals of at least 80×24, a step-by-step one elsewhere or with `--plain`.

**The [Sidecar Editor guide](sidecar-editor.md) explains the screen, every key, previews and troubleshooting.** All flags (`--build`, `--clean`, `--plain`, `--gallery`, `--filter`, `--sort`, `--preview`, `--no-preview`) are under [Options](sidecar-editor.md#options).

For a new batch of photos: `npm run sidecar -- --build --filter incomplete` builds the site, opens the editor on the photos that still miss something, and rebuilds when you quit if anything changed.

Needs an interactive terminal. When it exits with code 1: see the end of [Troubleshooting](sidecar-editor.md#troubleshooting).

### `npm run recover -- <url> [target-dir]`

Reconstruct an editable Obscura project from a deployed site's URL. Use this when your local setup is gone but the site is still live.

- `<url>` — landing URL of the live Obscura site (required).
- `[target-dir]` — defaults to the current directory. The recovered project is written into `target-dir/site/`, and `target-dir/recovery-report.md` lists what couldn't be recovered and what to check by hand.

**What the numbers mean:** at the end, recovery counts the content it wrote. "Pages of your own" are the files in `site/content/pages/`, without the homepage text. The next build reports many more pages, because it creates one for each photo, gallery, tag and location too:

```
✓ Recovered the content of your site: 6 galleries, 319 photos, 4 blog posts, 2 pages of your own
  The build creates more pages from it, e.g. one for each photo, tag and location.
```

**Recovery never overwrites a site:** if `target-dir/site/` already has something in it, it stops before doing anything. Move `site/` away or recover into another `target-dir`. The same goes for a second try after a recovery that broke off, and if you ran `npm run init` first. (The `--force` option of version 0.5.0 and older is gone.)

**What recovery extracts:**

- `site.yaml`: title, subtitle, description, base URL, theme, language (unless it is the default, English), social links (also on servers of their own, such as Mastodon or Bluesky instances; a link whose platform recovery can't tell is listed in `recovery-report.md`), default license (when all photos have the same one), default photographer (also when single photos name someone else; on sites built with 0.6.1 or older, Editorial and Kiezkicker only give it away when all photos have the same one), default gallery layout, hero image, custom navigation
- `galleries.yaml`: every gallery's slug, title, description and listed flag, and its `layout` where it differs from the site's default
- The text of the gallery overview (`site/content/photos/index.md`) and of each gallery (`site/content/photos/<gallery>/index.md`)
- Per-photo sidecar YAML: title, caption, date, camera, lens, focal length, aperture, ISO, shutter speed, location, photographer, license, tags, and `listed: false` for hidden photos
- Per-photo image: the largest variant offered by the upstream `<img srcset>` (typically the 2400 px WebP)
- Blog posts and pages: frontmatter + HTML-to-Markdown body, with photo references restored to `{{< photo "gallery/slug" >}}` shortcodes

**What it does not extract** (not recoverable from published HTML): GPS coordinates, EXIF data not displayed by the theme, the original full-resolution photos, and hidden photos (`listed: false` in the sidecar) that no photo shortcode shows and that aren't the `hero_image`.

**Check these settings yourself:** recovery doesn't restore them. `recovery-report.md` lists them too. Until you set them again, the defaults apply.

- `site.yaml`: `recent_shots_count`, `photo_display_fields`, `lightbox_display_fields`, everything below `images`, `read_gps_from_files`, `allow_config_edits`
- Only if the pages don't show them: `gallery_default_layout` in `site.yaml` and `layout` in `galleries.yaml`. Newspaper and Boutique have no layouts, so their sites never do; in the other themes, a homepage or gallery without photos doesn't.

**Unlisted galleries and hidden photos:** an unlisted gallery's photos are in the sitemap, so they are all recovered, except hidden ones. Its page isn't, but recovery knows its address from the photos it recovered (without any, the gallery isn't found) and recovers the gallery's title, description and own text from it, with `listed: false`. Sites built before Obscura 0.5.0 have no page for an unlisted gallery; recovery then uses the slug as its title (noted in `recovery-report.md`). A hidden photo isn't in the sitemap: recovery finds it when a photo shortcode in a post, page, gallery text or the homepage text shows it, or when it is the `hero_image` (an ordinary link isn't enough), and writes `listed: false` back into its sidecar. See [Unlisted galleries and hidden photos](./content-model.md#unlisted-galleries-and-hidden-photos).

**Identification:** Recovery requires the `<meta name="generator">` tag every Obscura theme emits. The richer `data-theme` / `data-version` attributes are used when present; older builds fall back to `theme=editorial` and the current Obscura version, with the assumptions noted in `recovery-report.md`. Recovery fails fast if the tag is missing or `/sitemap.xml` is unavailable.

### `npm run migrate`

Only for sites from early versions of Obscura that have `config/` and `content/` in the project folder: moves both into `site/`. The build tells you when you need it. If `site/config/site.yaml` already exists, it changes nothing.

### `npm run validate`

Fast content validation without image processing. Checks:

- Config files parse correctly (warns, like the build, about misspelled setting names, unknown names in lists and incomplete entries in `site.yaml`, and unknown fields and layouts in `galleries.yaml`)
- `hero_image` names one photo, or two different ones (warns, like the build, if it doesn't)
- Theme exists and has a valid manifest
- All image formats are supported
- Photo folders and `galleries.yaml` line up (warns, like the build, about a folder without an entry, an entry without a folder, or names that differ only in case)
- Every sidecar has its photo (warns, like the build, about those left behind by a renamed or deleted photo)
- Every photo is an image. It reads only the start of each file, so a photo that is cut off, for example by an interrupted copy, is found by the build instead. Photos with missing EXIF data are listed, relative to the project
- `listed` in sidecars and `galleries.yaml` is `true` or `false` (warns, like the build, about any other value: the photo or gallery stays listed)
- Sidecar values can be read (warns, like the build, about the wrong kind, such as `tags` that aren't a list)
- Slug uniqueness holds
- Photo shortcodes in posts, pages, the homepage text and gallery texts reference valid photos
- File names of posts and pages make good addresses (warns, like the build, about spaces, umlauts and the like), and no page has the address of a section, such as `blog.md`
- Pages parse correctly
- `page:` links in the navigation lead to an existing page; warns, like the build, about a word that is neither a section nor a page

Warnings don't fail the validation; errors do (exit code 1). Useful for quick feedback while writing content.

### `npm test`

Runs the test suite (Vitest). `npm run test:watch` keeps running and repeats the affected tests whenever a file changes.

### `npm run typecheck`

Type-checks TypeScript source without compiling.

### `npm run lint`

Runs ESLint on the source, the tests and the themes' tests.

### `npm run format`

Formats source files with Prettier. `npm run format:check` only reports files that aren't formatted, and changes nothing.

## Common Errors

| Error                         | Cause                                                                           | Fix                                                        |
| ----------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `Unsupported image format`    | An image Obscura can't read in a gallery folder (HEIC, RAW, GIF, …)             | Export it as JPEG, PNG, TIFF or WebP, or move it elsewhere |
| `Can't read photo …`          | The photo named is damaged or only partly copied                                | Export or copy it again, or take it out of the folder      |
| `Photo not found: "slug"`     | Shortcode references a photo that doesn't exist                                 | Check the slug in the file named, and the gallery name     |
| `Ambiguous photo slug "slug"` | Same filename in multiple galleries                                             | Use the full `gallery/photo` form                          |
| `Duplicate photo slug`        | Two files with the same name in one gallery                                     | Rename one of the files                                    |
| `Theme "X" not found`         | Theme name in `site.yaml` doesn't match a folder in `site/themes/` or `themes/` | Check the `theme` setting                                  |
| `Config file not found: …/site.yaml` | There is no site yet, or the command runs in the wrong folder            | Run `npm run init`, or create the file                     |
| `Config file not found: …/galleries.yaml` | `site/config/galleries.yaml` is missing                          | Create it: see [Gallery Configuration](content-model.md#gallery-configuration) |
| `Nested mappings are not allowed in compact mappings` | A text with a colon and no quotes, in the file and line named | Put the text in double quotes: `title: "Berlin: Mitte"` |
| `1 sidecar can't be read.`     | A YAML error in a photo's sidecar, or a file without fields or read permission  | Fix the file: the message names each one, with line and reason |
| `Invalid frontmatter in …`    | A post without `title` or `date`, or a page without `title`                     | Add the missing field at the top of the file               |
| `Navigation error: page "X" not found` | `page:X` in `navigation`, but no `site/content/pages/X.md`             | Correct the name; the message lists the pages there are    |
| `Dependencies are not installed`, `Some dependencies are missing` | Packages are missing, often after an update | Run `npm install`                                          |
| `Port 3000 is already in use` | Another `npm run dev`, or another program, uses the port                        | Use the server already running, or stop it                 |
