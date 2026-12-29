# ADR-023: One Reader for Sidecars, and Edits That Keep the File's Text

- **Date:** 2026-12-29
- **Status:** Accepted

## Context

YAML reads `title: 007` as the number 7 and `tags: [1.10]` as 1.1. The build
turned such numbers back into text, in YAML's spelling. The sidecar editor had
rules of its own and dropped everything that wasn't text, so changing the tags
of a photo deleted its numeric tags without a word (obscura-wa8z).

The editor also saved by writing the whole parsed file again. That respelled
fields nobody had touched (`007` became `7`) and changed line endings.

ADR-010 already keeps the build from changing existing sidecars, and ADR-022
already requires text-preserving edits, but only below `site/config/`.

## Decision

**One module interprets sidecars: `src/sidecar-values.ts`.** The build and the
editor both read through it. No other code interprets a sidecar's YAML values.

- **Names and free text are as typed:** title, caption, location,
  photographer, camera, license and tags use the text in the file, even where
  YAML sees a number.
- **Measurements are numbers:** a plain number as lens or shutter speed is
  shown without trailing zeros. Focal length and aperture are rounded to 2
  decimals.
- **Usual photographic notation is understood:** `50mm`, `f/2.8` and `ISO 200`
  are read as the number, because templates add the unit themselves.
- **Rounding happens where a value enters Obscura,** from EXIF or from a
  sidecar, through one function. Templates and editors get finished values.
  The sidecar keeps the number its author wrote.
- **A value that can't be read is reported, not dropped.** The build and
  `validate` warn; the editor refuses to change that field, because saving
  would delete what it can't show. `listed` keeps its own rule: any change
  replaces an unreadable value.

**Edits keep the file's text.** The editor replaces only the text of the
fields that were changed. Before writing, the result is compared with the
original, by source text and not by parsed value (`007` and `7` are the same
number). If anything else would change, nothing is written. The text functions
are shared with `src/config-edit.ts` in `src/yaml-edit.ts`; the
`allow_config_edits` check stays in `config-edit.ts` (ADR-022).

## Alternatives

- **Fix both readers separately:** smaller, but they would drift apart again.
- **One reader, but keep writing the whole file:** any save could still
  reformat untouched fields.
- **Parse sidecars with every value as text** (the `yaml` package's failsafe
  schema): keeps spellings without extra code, but can't tell `listed: false`
  from `listed: "false"`, and writing the file would still reformat it.

## Consequences

- What the editor shows, what it saves and what the site shows agree.
- A new sidecar field is added to the reader once, with its rule.
- A changed `007` is saved as `"007"`: YAML needs the quotes to keep it text.
- Changing tags still replaces the whole list, including its layout and any
  comments inside it.
- Tags such as `1.10` get a new page address, because they used to be `1.1`.
- Sites with values that were ignored silently get new warnings.

## Addendum (2026-12-29)

Shutter speed follows the same two rules (obscura-yai2). `2s` and `1/250s` are
read without the unit, because templates add it: until 0.6.1, generated
sidecars contained `2s`, which showed as "2ss". Exposures of one second or
more are rounded to 2 decimals. Text that isn't a time stays as typed.

Exposures from EXIF between 1/4 s and one second are written as `1/N` only if
that is the same time to 2 decimals, otherwise in seconds, `0.8` (obscura-70m2).
Until 0.6.1 they became the nearest fraction. Sidecars generated then keep it:
`1/2` can also be right, so it can't be corrected on reading.

An exposure time that isn't a positive number is unknown and left out
(obscura-3hqv). Until 0.6.1 it became `1/Infinity`, `1/NaN` or `Infinitys` in
generated sidecars. Nobody types these, so they are read as empty, without a
warning; the file is not changed.

The same goes for aperture, focal length and ISO from EXIF (obscura-x9iw).
`.nan` and `.inf`, which 0.6.1 and older generated from broken EXIF, are read
as empty without a warning. A `0` in a sidecar is kept and overrides EXIF: it
may be there to hide a wrong value. Themes and the editor don't show it.
