# A richer example site — design

Ticket: obscura-dsza · Approved by the maintainer on 2026-12-26

## Why

`npm run init` copies `examples/default-site/site/` into a new `site/`. What
people see after their first build is bare: one gallery of 6 photos, one blog
post of 158 words, three short pages. It doesn't show what an Obscura site looks
like once it has content: several galleries, posts that embed photos, tag pages,
captions. The contact page also has the wrong mail address.

## What

- **A second gallery, `usa`** ("United States of America"), 8 photos from the
  maintainer's own work (source: `~/Code/homepages/coma.photography.kiezkicker`,
  read only):
  - Wyoming: `L1004811` (Teton range), `L1004836` (Grand Teton, lake),
    `LIMG_8732` (fence at sunrise), `LIMG_8746` (river at sunset),
    `LIMG_8634` (Wyoming Shelter, the 8th photo, my pick)
  - New York: `L1005072` (Manhattan skyline), `L1005241` (from Rockefeller
    Center), `L1005554` (fire escapes)
  - Listed, with a short gallery description and an `index.md` intro.
- **`sample` stays as it is**: same 6 photos, including the self-portrait.
- **Captions for all 14 photos**, the 6 existing ones checked and the 8 new
  ones written. Titles for the new photos where the source says "Untitled";
  location, tags and EXIF from the source sidecars.
- **3 new blog posts**, short (about 250–400 words each), real text in the
  playful tone of the existing pages, each about the photos it embeds with
  `{{< photo … >}}` shortcodes. Post tags overlap with photo tags, so tag pages
  and cross-links have something to show. Proposed topics:
  1. A week in Wyoming and New York (the `usa` photos, landscapes vs. city)
  2. Shooting film in Hamburg (the film photos in `sample`)
  3. Why every photo deserves a caption (the sidecar workflow, `npm run sidecar`)
  `welcome.md` stays, with its "What's next" list pointing at both galleries.
- **Mail address** on the contact page: `jens@obscura.md`.
- **All rights reserved, made explicit.** The repo is MIT, and today nothing
  carves the photos out of it:
  - `examples/default-site/PHOTOS-LICENSE.md` says it: the photographs in
    the example are © Jens Comiotto-Mayer, all rights reserved, not covered
    by the MIT license; copies of the repository (clones, forks) excepted.
    The README says the same in one line. `LICENSE` itself stays pure MIT:
    extra text there makes GitHub's license detection show "Other" instead
    of MIT (decided during implementation).
  - Every example sidecar gets `photographer: Jens Comiotto-Mayer` and
    `license: all-rights-reserved`, so photo pages show it.
  - The `sample` and `usa` intros and the welcome post say: these photos are
    © the maintainer, replace them before you publish.

## Constraints

- Photos: resized with sharp (already a dependency), 1600 px on the long side,
  JPEG about quality 80, roughly 300 KB each, about 2.5 MB added in total.
- Keep the camera EXIF (camera, lens, date, settings): Obscura reads it and the
  example should show it. **Strip GPS** and other location metadata: the
  example sidecars have no coordinates, and the files shouldn't either.
- The source folder is read only. Nothing in the maintainer's sites or in the
  untracked `site/` changes.
- No code changes; `npm run init` keeps working as is.

## Goals, non-goals, anti-goals

- Goal: after `npm run init && npm run build`, a site that looks lived-in with
  every built-in theme (editorial, kiezkicker, newspaper).
- Non-goal: a third gallery, more photos in `sample`, lorem ipsum.
- Anti-goal: anything that reads as if the photos were free to reuse; people in
  the new photos; a noticeably bigger clone.

## Approaches

The how has one sensible way (photos as resized copies with EXIF minus GPS;
text in sidecars and Markdown like any real site). The real choice was who
picks the photos: a contact sheet for the maintainer (chosen), the maintainer
naming files, or me picking alone. The maintainer chose 1–7 from the sheet and
left the 8th to me.

## Left to the builder

- Exact titles, captions and post texts (the maintainer reviews them).
- Which existing photos each post embeds, and the post dates.
- `L1005241` has no EXIF in its source; it stays without, or gets the date from
  its neighbour `L1005240` if that file has it.

## Checks

- `npm run init` into a scratch copy, `npm run build`: no errors, both
  galleries, 4 posts, tag pages; look at it in all three themes.
- `npm test`, lint, format:check green; repo size growth as planned.
