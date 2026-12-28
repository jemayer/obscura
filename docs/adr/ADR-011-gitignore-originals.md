# ADR-011: Gitignore Strategy for Original Images

- **Date:** 2026-02-27
- **Status:** Accepted

## Context

Photography portfolios contain large image files — a single RAW export as JPEG can be 20-50 MB. A gallery of 100 photos could easily exceed 2 GB. Git is not designed for large binary files, and hosting services (GitHub, GitLab) impose repository size limits.

At the same time, the project contains many files that *should* be version-controlled: sidecar YAML files, Markdown posts and pages, configuration, templates, and documentation.

## Decision

Original image files are gitignored by extension:

```
site/content/photos/**/*.jpg
site/content/photos/**/*.jpeg
site/content/photos/**/*.png
site/content/photos/**/*.tiff
site/content/photos/**/*.tif
site/content/photos/**/*.webp
```

The `dist/` output directory is also gitignored.

Everything else under `site/` — sidecar YAML files, Markdown content, config files, custom themes — is *not* gitignored and can be safely committed. Whether a user chooses to version-control their `site/` content is up to them; it becomes relevant when deploying via CI (e.g., GitHub Pages with a build action) or managing the project as a fork or subtree.

## Consequences

- The repository stays small and fast to clone, regardless of portfolio size
- Sidecar YAML files (which live alongside the images) are not gitignored, so users can commit them to preserve their metadata library
- Users must manage original images outside of git (local backup, cloud storage, NAS, etc.)
- A fresh clone requires the user to provide their images before building — the build will warn about missing images referenced by sidecars
- This is the standard approach for content-heavy static sites and aligns with how tools like Hugo and Gatsby handle large assets

## Addendum (2026-12-28): The warning about missing images

The consequence above, "the build will warn about missing images referenced by
sidecars", was only implemented with `obscura-iuef`; until then, a sidecar
without its photo was skipped silently. The build and `npm run validate` now
give one warning per gallery: it lists the sidecars without a photo, or, if the
gallery has no photos at all (a fresh clone), only says how many there are. It
never stops the build.

## Addendum (2026-12-28): Extensions in upper case

The patterns above only matched lower-case extensions, so on Linux a camera's
`IMG_1234.JPG` was not ignored. `.gitignore` now matches both cases
(`*.[jJ][pP][gG]` and so on).
