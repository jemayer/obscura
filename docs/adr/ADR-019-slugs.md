# ADR-019: Transliterating Slugs and Naming Image Files After Them

- **Date:** 2026-12-11
- **Status:** Accepted

(ADR-018 is reserved for the EXIF/XMP/IPTC extraction work in PR #3.)

## Context

Photo filenames, tags, and locations become URL slugs. The three slug
functions in `src/slugs.ts` lowercased the text and then **deleted every
character outside `a-z0-9`**:

| Input | Old slug | New slug (this ADR) |
|---|---|---|
| `Köln` | `kln` | `koeln` |
| `Straße` | `strae` | `strasse` |
| `Müller-Lüdenscheid` | `mller-ldenscheid` | `mueller-luedenscheid` |
| `Crème Brûlée` | `crme-brle` | `creme-brulee` |
| `東京` | *(empty)* — page at `/tags//` | `東京` — page at `/tags/東京/`, linked as `/tags/%E6%9D%B1%E4%BA%AC/` |
| `📷` | *(empty)* | `6a8fe57e` (short hash) |
| `black & white` / `black-white` | both `black-white` — one page overwrote the other | both `black-white` — one shared page, with a build warning |
| `Köln Dom, 2024.jpg` | `kln-dom-2024`, images `Köln Dom, 2024-400w.webp` | `koeln-dom-2024`, images `koeln-dom-2024-400w.webp` |

Obscura's main audience writes German place names, so this broke readable
URLs for a large share of real sites.

Separately, generated image files kept the **original filename**: the photo
page for `Köln Dom, 2024.jpg` was at `…/kln-dom-2024/`, but its images at
`…/Köln Dom, 2024-400w.webp`. Spaces in those paths broke `srcset` (a space
separates URL and width) and the dev server returned 404 for them, because it
looked up the still-encoded request path (issue #4, reported by macintux, with
a fix branch).

## Decision

**One `slugify()` for filenames, tags, and locations:**

1. Lowercase.
2. German transliteration: `ä → ae`, `ö → oe`, `ü → ue`, `ß → ss` (upper case
   included, since it runs after lowercasing).
3. Latin letters that don't decompose: `æ → ae`, `œ → oe`, `ø → o`, `ł → l`,
   `đ/ð → d`, `þ → th`, `ı → i`.
4. Other Latin accents are dropped via NFD (`é → e`, `ñ → n`). Combining marks
   are only stripped from Latin letters: in other scripts they carry meaning
   (`が` is `か` plus a mark).
5. **Non-Latin scripts are kept** (`東京`, `москва`). URLs to them are
   percent-encoded wherever Obscura writes a URL (`url`/`absurl` filters,
   `srcset`, photo cards), so HTML, RSS, and sitemaps stay valid. Readable,
   and what Hugo and WordPress do as well.
6. Spaces and underscores become hyphens; everything else is removed.
7. A slug that would be empty (e.g. emoji only) becomes a short, stable
   SHA-256 prefix instead.

**German rules apply to everyone**, without a setting. They are wrong for some
languages (in Turkish or Hungarian, `ö` is usually written `o`), but correct
for the main audience, and still readable for everyone else. A setting can be
added later if someone needs it.

**Image files are named after the photo slug** (`koeln-dom-2024-400w.webp`),
so image URLs never contain spaces, commas, or umlauts. This fixes the
`srcset` part of issue #4 at the root. `IMAGE_PIPELINE_VERSION` is bumped, so
every image is regenerated once.

**Tags and locations are grouped by slug**, not by lowercased text, so two
spellings that share a URL share one page instead of overwriting each other.
The build warns when that happens with genuinely different spellings
(`black & white` / `black-white`, `Köln` / `Koeln`).

**Photo slugs from before this ADR keep working as aliases.** The slug index
and the rendering photo index also register each photo under its old slug.
Shortcodes and `hero_image` that use it resolve to the photo, and the build
prints a warning naming the new slug. A real photo always wins over an alias.
Two photo files that transliterate to the same slug (`Köln.jpg` /
`Koeln.jpg`) remain a hard error, as duplicate slugs always were.

**The dev server decodes request paths once** before looking up files in
`dist/`, strips the query string and `base_path` (as a whole segment only),
and refuses anything that resolves outside `dist/`. Taken from macintux's
branch for issue #4, moved into `src/dev-server.ts` so it can be tested.

## Alternatives considered

- **ASCII only, hash for non-Latin text**: works everywhere, but `/tags/t-3f9a2c/`
  is unreadable for anyone tagging in their own script.
- **Keep original image filenames and percent-encode them** (macintux's
  branch): smaller change, no regeneration, but URLs stay ugly and every place
  that builds an image URL has to remember to encode.
- **Hard error for old photo slugs**: simplest, but every site with an umlaut
  in a photo filename referenced from a post would fail to build after
  updating.
- **Configurable transliteration per language**: more correct for some
  languages, but no one has asked for it yet.

## Consequences

- Tag and location pages for names with umlauts or accents get new URLs
  (`/tags/kln/` → `/tags/koeln/`). External links to the old URLs break.
  Documented in the CHANGELOG.
- Photo pages and image files for such photos move too; images are
  regenerated once. The next build removes the old image files (ADR-013
  addendum).
- The legacy aliases (`legacySlugify`) can be removed in a future version,
  after users have had time to act on the warnings.
- `recover` decodes slugs from percent-encoded URLs, so non-Latin sites
  round-trip.

## Addendum (2026-12-28): File names of posts and pages

They are not turned into slugs: the file name goes into the URL as it is, as it
always has. Applying `slugify()` would move published pages and break links to
them, and people type these names themselves, while cameras name photos.
Instead, the build and `npm run validate` warn about names `slugify()` would
change and suggest a better one (`src/content-file-names.ts`). Underscores are
left alone: they do no harm in a URL.
