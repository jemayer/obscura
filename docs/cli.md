# CLI Reference

## Commands

### `npm run build`

Runs the build pipeline with incremental image caching:

1. Loads configuration (`site/config/site.yaml`, `site/config/galleries.yaml`)
2. Validates image formats
3. Generates sidecar YAML for photos without them
4. Reads EXIF data and merges with sidecars
5. Loads blog posts and resolves photo shortcodes
6. Loads pages
7. Processes images (resize, WebP conversion, thumbnails) — **skips unchanged photos via cache**
8. Removes images in `dist/assets/images/` that no current photo produces (deleted, renamed or moved photos, removed galleries) and lists them
9. Renders all templates
10. Generates RSS feed and sitemap

Output goes to `dist/`. The image cache manifest is stored in `.cache/image-cache.json` and persists across builds. Previously processed images in `dist/assets/images/` are preserved, so only new or modified photos are re-processed. Images that no current photo produces are deleted, so `dist/` only ever contains what the site uses:

```
Image cache: 27/28 photos skipped (unchanged)
Removed 5 image files no longer used by any photo:
  - assets/images/sample/sample-06-{400w,800w,1200w,2048w,thumb}.webp
```

`dist/assets/images/` belongs entirely to the build: don't put files there by hand.

**On success (cached):**
```
Obscura — building site…

Image cache: 28/28 photos skipped (unchanged)
✓ Built 42 pages, 28 photos in 210ms
```

**With warnings** (e.g., missing EXIF data):
```
⚠ Warnings:

⚠ Missing or corrupt EXIF data in 3 photos:
  - site/content/photos/mono/old-scan.jpg (no date, no camera info)
  - site/content/photos/street/phone-snap.jpg (no lens info)
  Tip: fill in the missing fields in the corresponding sidecar YAML files.

✓ Built 42 pages, 28 photos in 1234ms
```

**On error** (hard errors abort the build):
```
✗ Build failed: Unsupported image format: site/content/photos/mono/sketch.psd
```

### `npm run build:clean`

Same as `npm run build`, but wipes `dist/` and `.cache/` entirely before building. All images are re-processed from scratch. Use this when you suspect cache inconsistencies or want a guaranteed-fresh output.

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
- Rebuilds automatically on file changes

Press `Ctrl+C` to stop.

### `npm run dev:clean`

Same as `npm run dev`, but the initial build wipes `dist/` and `.cache/` for a clean start. Subsequent watch-triggered rebuilds use caching normally.

You can also pass the flag directly: `npm run dev -- --clean`.

### `npm run sidecar`

Interactive editor for filling in sidecar YAML metadata photo-by-photo, with terminal image previews.

After importing a batch of photos, their auto-generated sidecars have EXIF data (date, camera, lens) but leave `title`, `location`, `caption`, and `tags` empty. This tool walks you through each photo so you can fill in the missing fields without hand-editing YAML files.

**Workflow:**

1. **Gallery selection** — pick a gallery or edit across all galleries
2. **Filter** — edit all photos, or narrow to those missing a specific field (title, location, caption, or tags)
3. **Per-photo editing** — for each photo:
   - Displays an image preview in the terminal (requires iTerm2 or Kitty for best results; falls back gracefully in other terminals)
   - Shows read-only EXIF context (camera, date, lens)
   - Prompts for title, location, caption, and tags
   - Press Enter on any field to keep its current value
4. **Navigation** — after each photo, continue to the next or quit early

Changes are saved to disk immediately after each photo. Already-saved edits are preserved if you quit partway through.

**Example session:**

```
$ npm run sidecar

  Obscura — sidecar editor

◆  Which gallery?
│  ● Sample Gallery (10 photos)
│  ○ All galleries (10 photos)
└

◆  Which photos?
│  ● All photos (10)
│  ○ Missing title (6)
│  ○ Missing location (8)
│  ○ Missing caption (9)
│  ○ Missing tags (7)
└

◇  Photo 1 of 6 — coma-photography-poly-00063.jpg
│
│  [image preview]
│
│  LEICA CAMERA AG LEICA Q2 · 2022-07-14

◆  Title (current: "")
│  Red Umbrella
└

◆  Location (current: "")
│  Baltic Sea, Germany
└

◆  Caption (current: "")
│  A lone figure with a red umbrella stands against the fog.
└

◆  Tags (comma-separated, current: none)
│  baltic sea, minimalistic, moody
└

✓  Saved coma-photography-poly-00063.yaml

◆  Next action?
│  ● Continue to next photo
│  ○ Quit
└
```

**Tips:**

- Run `npm run sidecar` right after importing new photos — the tool auto-generates any missing sidecar files before starting the edit loop
- Use the "Missing \<field\>" filters to focus on incomplete metadata
- Press `Ctrl+C` at any prompt to quit; already-saved photos are not affected

### `npm run recover -- <url> [target-dir] [--force]`

Reconstruct an editable Obscura project from a deployed site's URL. Use this when your local setup is gone but the site is still live.

- `<url>` — landing URL of the live Obscura site (required).
- `[target-dir]` — defaults to the current directory. The recovered project is written into `target-dir/site/`, and `target-dir/recovery-report.md` summarises anything that couldn't be fully recovered.
- `--force` — proceed even if `target-dir/site/` already exists and is non-empty. Existing files may be overwritten.

**What recovery extracts:**

- `site.yaml`: title, subtitle, description, base URL, theme, language (unless it is the default, English), social links, default photographer, image breakpoints
- `galleries.yaml`: every gallery's slug, title, description, layout, and listed flag
- Per-photo sidecar YAML: title, caption, date, camera, lens, focal length, aperture, ISO, shutter speed, location, photographer, license, tags
- Per-photo image: the largest variant offered by the upstream `<img srcset>` (typically the 2400 px WebP)
- Blog posts and pages: frontmatter + HTML-to-Markdown body, with photo references restored to `{{< photo "gallery/slug" >}}` shortcodes

**What it does not extract** (not recoverable from published HTML): GPS coordinates, EXIF data not displayed by the theme, the original full-resolution photos.

**Identification:** Recovery requires the `<meta name="generator">` tag every Obscura theme emits. The richer `data-theme` / `data-version` attributes are used when present; older builds fall back to `theme=editorial` and the current Obscura version, with the assumptions noted in `recovery-report.md`. Recovery fails fast if the tag is missing or `/sitemap.xml` is unavailable.

### `npm run validate`

Fast content validation without image processing. Checks:

- Config files parse correctly
- Theme exists and has a valid manifest
- All image formats are supported
- Gallery directories exist and photos are loadable
- Slug uniqueness holds
- Blog post shortcodes reference valid photos
- Pages parse correctly

Useful for quick feedback while writing content.

### `npm test`

Runs the test suite (Vitest).

### `npm run typecheck`

Type-checks TypeScript source without compiling.

### `npm run lint`

Runs ESLint on `src/`.

### `npm run format`

Formats source files with Prettier.

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `Unsupported image format` | An image Obscura can't read in a gallery folder (HEIC, RAW, GIF, …) | Export it as JPEG, PNG, TIFF or WebP, or move it elsewhere |
| `Photo not found: "slug"` | Shortcode references a photo that doesn't exist | Check the slug spelling and gallery name |
| `Ambiguous photo slug "slug"` | Same filename in multiple galleries | Use the full `gallery/photo` form |
| `Duplicate photo slug` | Two files with the same name in one gallery | Rename one of the files |
| `Theme "X" not found` | Theme name in `site.yaml` doesn't match a folder in `site/themes/` or `themes/` | Check the `theme` setting |
