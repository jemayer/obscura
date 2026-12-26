# Shortcodes accept the photo's file name (obscura-zvsy)

Status: approved 2026-12-26 (behaviour table in the conversation).

## Intent

A photo shortcode needs the photo's slug: `{{< photo "usa/limg-8634" >}}`
works, `{{< photo "usa/LIMG_8634" >}}` fails the build with "Photo not
found". Camera file names are usually upper case with underscores, so the
obvious thing to write is a hard error. The shortcode should also accept the
file name as it appears in the folder.

## Behaviour

| Shortcode                       | Result                           |
| ------------------------------- | -------------------------------- |
| `"usa/l1005554"`                | works (slug, as today)           |
| `"usa/L1005554"`                | works                            |
| `"usa/LIMG_8634"`               | works                            |
| `"usa/LIMG_8634.jpg"`           | works                            |
| `"LIMG_8634"`                   | works if only one gallery has it |
| `"IMG_9999"` (no such photo)    | build fails: "Photo not found"   |
| `"IMG_0001"` (in two galleries) | build fails: "Ambiguous"         |

- The photo part goes through the same `slugify` as photo file names. A
  known photo extension (the set `isPhotoFile` uses) is dropped first; any
  other dot is handled by `slugify` like other punctuation.
- The gallery part is used as written: gallery slugs are folder names from
  `galleries.yaml`.
- Error messages quote what the user wrote.
- `hero_image` in site.yaml uses the same lookup, so it accepts file names
  too.

## How

In `SlugIndex.resolve` (src/slugs.ts), normalise the reference before the
existing lookups. `slugify` leaves valid slugs (current and older ones)
unchanged, so everything that works today keeps working, including the
outdated-slug warning.

## Approaches

1. **Normalise in `resolve` (chosen):** one place, covers shortcodes and
   `hero_image`.
2. Register file names as extra keys in the index: more state, and two
   spellings of a file name would still miss.

## Non-goals

- No change to slugs, photo URLs or the error policy.

## Docs

`docs/content-model.md`, Photo Shortcode: the file name works too.
