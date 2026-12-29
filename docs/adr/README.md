# Architecture Decision Records

Why Obscura is built the way it is, one decision per file. Look here before changing something listed below. How to add one: [CONTRIBUTING.md](../../CONTRIBUTING.md#architecture-decision-records).

All of these are accepted and in force, unless marked as superseded.

## Tools and libraries

| ADR | Decision |
|---|---|
| [001](ADR-001-typescript.md) | TypeScript in strict mode, no `any` |
| [002](ADR-002-nunjucks.md) | Nunjucks renders the templates |
| [003](ADR-003-sharp.md) | sharp processes the images |
| [004](ADR-004-exifr.md) | exifr reads EXIF data (superseded by 024) |
| [005](ADR-005-unified-remark.md) | unified/remark processes Markdown |
| [006](ADR-006-photoswipe.md) | PhotoSwipe is the lightbox |
| [007](ADR-007-vitest.md) | Vitest runs the tests |
| [008](ADR-008-beans.md) | Beans tracks tickets as files; open ones live in this repository |
| [012](ADR-012-eslint-prettier.md) | ESLint lints, Prettier formats; tests are checked too |
| [021](ADR-021-ink.md) | Ink draws full-screen and live terminal output |
| [024](ADR-024-exifreader.md) | ExifReader reads the metadata of photos; GPS only for new sidecars, if `read_gps_from_files` is on |

## Content and configuration

| ADR | Decision |
|---|---|
| [009](ADR-009-slug-namespacing.md) | A photo's slug is `<gallery>/<file name>`; ambiguous shortcodes fail the build |
| [010](ADR-010-sidecar-auto-generation.md) | The build creates missing sidecars and never changes existing ones |
| [011](ADR-011-gitignore-originals.md) | Original photos are gitignored |
| [014](ADR-014-site-directory.md) | Everything the user owns lives in `site/` |
| [017](ADR-017-content-dates.md) | Content dates are wall-clock values without a timezone |
| [019](ADR-019-slugs.md) | One `slugify()` for file names, tags and locations, with transliteration; image files are named after the slug |
| [022](ADR-022-config-edits.md) | `allow_config_edits` protects everything below `site/config/` from tools |
| [023](ADR-023-sidecar-values.md) | One module reads sidecars, text stays as typed; the editor changes only the text of edited fields |

## Build output and themes

| ADR | Decision |
|---|---|
| [013](ADR-013-image-cache.md) | Unchanged photos are skipped by content hash; orphaned images are removed |
| [015](ADR-015-generator-meta-marker.md) | The generator meta tag carries what recovery needs |
| [016](ADR-016-image-dimension-cap.md) | `max_dimension` caps the longest side of generated images |
| [020](ADR-020-self-contained-themes.md) | A built-in theme is one folder, with its own tests and README |

ADR-018 is unused: it was reserved for [PR #3](https://github.com/jemayer/obscura/pull/3), see ADR-024.
