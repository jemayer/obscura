# Build output: EXIF warnings as one line — design

Ticket: obscura-5mi8 · Approved by the maintainer on 2026-12-25

## Why

`npm run build` lists every photo with incomplete EXIF data, one line per
photo with its absolute path. On the maintainer's site that is 93 of 105
lines, the same "no lens info" again and again. The maintainer wants a clean,
good-looking build output; the list is there when asked for.

## What

Normal `npm run build`:

```
Obscura — building site…

Image cache: 320/320 photos skipped (unchanged)

⚠ 91 photos with incomplete EXIF data (missing camera, lens or date).
  List them with: `npm run build -- --with-warnings`.

✓ Built 399 pages, 320 photos in 2441ms
```

The wording is the maintainer's, backticks included. One photo reads
"1 photo with incomplete EXIF data …". Follow-up by the maintainer: the hint
goes on its own indented line, and one empty line (never two) sets apart the
notices (ℹ), the warnings and the final ✓ line, in plain and live output.

With `--with-warnings`: the full list as today, but each photo once (a photo
that just got its sidecar was reported twice: once by sidecar generation, once
by gallery loading) and paths relative to the project (`site/content/photos/…`).

## Goals, non-goals

- Goal: one summary line by default, the full list with `--with-warnings`, in
  both the plain and the live output (and in `npm run sidecar -- --build`,
  which uses them).
- Non-goal: other warnings (tag spellings sharing a URL, outdated slugs, image
  settings). They are rare and each one is a thing to fix; they stay in full.
- Non-goal: `npm run dev` prints no end-of-build warnings today; it stays so.
- Non-goal: `npm run validate` is a check command; it keeps the full list.
- Non-goal: whether a sidecar that fills in camera/lens should silence the
  warning. Separate question.

## Approaches

1. **`build()` returns the EXIF findings as data** (`exifWarnings`, one per
   photo); the reporters choose summary or list. Chosen: the pipeline never
   prints (ADR-021), presentation stays in the reporters.
2. `build()` takes a verbosity option and formats the text itself. Rejected:
   puts presentation into the pipeline.

## Shape

- `BuildResult.exifWarnings: readonly ExifWarning[]`, merged per file path;
  `BuildResult.warnings` no longer contains the EXIF text.
- `exif.ts`: `exifSummaryLine(count)`; `formatExifWarnings(warnings, projectDir?)`
  shows paths relative to `projectDir` when given.
- Reporters take `{ withWarnings }`; with only the summary (no other
  warnings) the plain reporter prints it without the "⚠ Warnings:" header.
- `cli.ts` reads `--with-warnings`. Documented in `docs/cli.md`.
