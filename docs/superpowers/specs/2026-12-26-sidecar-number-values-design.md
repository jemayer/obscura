# Sidecar number values don't break the build (obscura-m1r2)

Status: approved 2026-12-26.

## Intent

A sidecar with a YAML number for `camera` or `lens` (`lens: 50`,
`camera: 5`) crashes the build: the merge passes the number to
`tidyLens`/`tidyCamera`, which call string methods
(`TypeError: lens.replace is not a function`). The goal is that such a
sidecar never breaks a build. Judging whether the value makes sense is a
non-goal (maintainer decision: "we can't care for ALL eventualities").

## Behaviour

- `camera`, `lens`, `shutter_speed` and `license` are used as text when
  YAML reads them as numbers (`lens: 50` shows "50"), the same as title,
  location, caption, photographer and tags since obscura-c51x. No warning.
- A value of only spaces counts as missing for camera, lens, shutter speed,
  license and photographer: the file's EXIF or the site default fills in,
  and the EXIF warning (obscura-rb31) counts the field as missing.

## Approaches

1. **Use numbers as text, silently (chosen):** matches c51x; nothing
   breaks and nothing is lost.
2. Use them as text and warn for camera and lens (a plain number is never
   a full name): catches `camera: 5`, but adds plumbing for a guess.
   Declined by the maintainer.
3. Fail the build: hard errors are kept for things that break the site.

## Non-goals

- The sidecar editor (`src/sidecar-edit.ts`) shows number values as empty
  fields: separate issue, not a crash.
- Plausibility checks on any value.

## Docs

`docs/content-model.md`: the sentence on numbers read as text lists camera,
lens, shutter speed and license too.
