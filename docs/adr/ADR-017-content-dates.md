# ADR-017: Content Dates Are Timezone-Free Wall-Clock Values

- **Date:** 2026-12-11
- **Status:** Accepted

## Context

Photo capture dates and blog post dates were interpreted differently at every
step, and the result depended on the timezone of the machine running the build:

- A sidecar or frontmatter date like `2024-06-15` was parsed as midnight
  **UTC** (`new Date('2024-06-15')`), but the template filters read it with
  **local** getters (`getDate()`, `getMonth()`). Built anywhere west of UTC,
  every date rendered one day early: "14 June 2024".
- exifr turns the EXIF text `2024:06:01 23:30:00` into a **local** `Date`, and
  sidecar generation wrote it out via `toISOString()` (**UTC**). Built in New
  York, an evening photo got the next day in its sidecar; built in Berlin, a
  photo taken just after midnight got the previous day.
- The "1 Jan 1970 means no date" filter used local getters, so west of UTC it
  no longer recognised the placeholder.

None of this showed up in CI or locally, because both ran in or close to UTC.
It was reported by a user in the US (PR #5, PR #6, and a follow-up for blog
posts by macintux).

A camera records the clock time on the camera, not an instant: EXIF
`DateTimeOriginal` has no timezone (the optional `OffsetTimeOriginal` is often
missing or wrong). A post's `date: 2024-06-20` is a calendar day. In both cases
the photographer means "the date as I wrote it", independent of where the site
is built or viewed.

## Decision

**Content dates are wall-clock values without a timezone.** They are kept as a
`Date` whose **UTC** fields hold the written year, month, day, and time, and
they are only ever read with UTC getters. One module, `src/dates.ts`, does all
parsing and formatting:

- `parseContentDate()` accepts `YYYY-MM-DD`, `YYYY-MM-DD HH:MM[:SS]`, the EXIF
  form `YYYY:MM:DD HH:MM:SS`, and ISO timestamps. A timezone suffix (`Z`,
  `-05:00`) is **ignored**, so a sidecar written as
  `2026-11-24T23:30:00-05:00` keeps the day it says: 24 November. Impossible
  dates (`0000:00:00`, `2024-02-30`) are rejected.
- EXIF dates are read as raw text (exifr option `reviveValues: false`), so no
  timezone conversion happens at all.
- The template filters `dateformat` and `datereadable` read UTC fields.
  `isodate` now emits a date only (`2024-06-15`), which is what a
  `<time datetime>` for a calendar day should be. A new `rfc822` filter
  produces the date format RSS 2.0 requires for `<pubDate>`.
- The epoch placeholder check compares the written calendar day with
  `1970-01-01`. It applies to photo dates only, where it is an EXIF default; a
  blog post may legitimately be dated anything.

The build timestamp and `current_year` stay in local time: they describe the
build, not the content, and do not go through these filters.

## Alternatives considered

- **Mark calendar dates and switch getters per date** (PR #6): photo dates were
  added to a `WeakSet`, and the filters used UTC getters for marked dates and
  local getters for all others. It fixes the symptom, but the mark belongs to
  one object: any copy (`new Date(d)`) silently loses it, and the bug returns
  without an error. One rule for every content date cannot drift like that.
- **Day-only dates** (PR #6 for photos): dropping the time of day is simpler,
  but loses the order of photos taken on the same day when they fall back to
  their EXIF date. Keeping the written time costs nothing under the same rule.
- **Store dates as strings**: would make the type itself say "no timezone", but
  every sort and comparison in the pipeline uses `Date`, and the templates
  receive `Date` objects. A much larger change for the same behaviour.
- **Honour `OffsetTimeOriginal` and convert to real instants**: correct in
  theory, but the tag is often absent or wrong, and the photographer wants the
  date as shot, not converted to the build machine's zone.

## Consequences

- Dates render identically in every build timezone. CI runs the test suite in
  `America/Los_Angeles` and `Pacific/Auckland` in addition to UTC so this
  cannot regress unnoticed.
- `isodate` output changes from `2024-06-15T00:00:00.000Z` to `2024-06-15`.
  Custom themes that used `isodate` for an RSS `<pubDate>` should switch to
  `rfc822`.
- Existing sidecars keep working. Sidecars generated in an affected timezone
  may already contain a shifted day; Obscura cannot tell, so the user has to
  correct them (or clear the field to re-read EXIF). Documented in the
  content model.
- New code must not call `new Date(string)` or local getters on content dates;
  it goes through `src/dates.ts`.
