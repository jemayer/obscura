# EXIF warnings count the sidecar (obscura-rb31)

Status: approved 2026-12-26.

## Intent

`npm run build -- --with-warnings` lists photos with incomplete EXIF data and
says: "Tip: fill in the missing fields in the corresponding sidecar YAML
files." Following the tip changes nothing, because the check only looks at
the photo file's own EXIF. Every new user sees this on their first build:
the example photo `sample-02` (RICOH GR III, no lens in its EXIF) has `lens:`
in its sidecar and is still warned about.

The warning should be about what the site is missing, so that the tip works
as written.

## Behaviour

- A photo is warned about only when date, camera or lens is still missing
  after its sidecar is merged with its EXIF (the merged `PhotoMetadata`;
  the sidecar wins, as today).
- The wording is unchanged:
  - A file with EXIF lists what is still missing: `no date`,
    `no camera info`, `no lens info`.
  - A file without usable EXIF keeps its label, `no EXIF data` or
    `corrupt EXIF`, as long as anything is still missing. Once its sidecar
    fills date, camera and lens, it drops off the list too.
- The summary line, the list format and the tip stay as they are.

## How

- The check runs in gallery loading (`src/gallery.ts`), right after
  `loadAndMergeMetadata`, on the merged metadata already in memory. No
  extra file reads: every build already reads every sidecar there.
- Gallery loading becomes the only source of EXIF warnings. Sidecar
  generation (`src/sidecar.ts`) stops reporting them: a fresh sidecar holds
  only what the file's EXIF has, so gallery loading reaches the same verdict.
  This drops a second EXIF read for photos without a sidecar.

## Approaches

1. **Check after the merge (chosen):** the tip becomes true, and photos
   that look complete on the site stop being reported.
2. **Reword the tip** to say the warning is about the file: every user is
   still warned about photos that are fine on the site, and the maintainer's
   site (91 photos, mostly fixed-lens cameras without a lens entry) can
   never get rid of it.

## Non-goals

- Fields beyond date, camera and lens (focal length, ISO, GPS) stay
  unchecked, as today.
- No change to how sidecars and EXIF are merged.

## Docs

`docs/cli.md`, warnings section: "missing in the file and in its sidecar".
