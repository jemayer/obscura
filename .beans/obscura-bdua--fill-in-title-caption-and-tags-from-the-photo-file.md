---
# obscura-bdua
title: Fill in title, caption and tags from the photo file (XMP/IPTC)
status: draft
type: feature
created_at: 2026-12-29T17:15:17Z
updated_at: 2026-12-29T17:15:17Z
blocked_by:
    - obscura-ea52
---

## Idea

Many photographers title, caption and tag their photos in Lightroom, Capture One or darktable, which can write this into the exported file as XMP or IPTC. Today they have to type it again in Obscura. When the build creates a sidecar, it could fill in these fields from the file.

ExifReader (obscura-ea52) reads both formats. Tried on 2026-12-29:

- Title and keywords were read from generated JPEG, WebP and TIFF files, but not from a PNG.
- On a real site with 319 photos, 105 have XMP keywords and 306 have IPTC data, but only one has an XMP title and one an XMP description. Which IPTC fields are filled wasn't checked.

## To decide

- [ ] Which fields: title, caption, tags; also location, photographer and license?
- [ ] Only for new sidecars? Existing ones are never changed by the build (ADR-010)
- [ ] Always, or only if wanted? Keywords can be many, or not meant for the public (names of people, for example), and each tag gets a page. Look for a way without a new setting first (PRD, "Design Principles")
- [ ] XMP before IPTC if both are there and differ?
- [ ] Hierarchical keywords ("Places|Berlin"): last part only, or leave out?

## Todo

- [ ] Make `@xmldom/xmldom` a dependency of Obscura: ExifReader needs it for XMP, and prints a warning of its own when it is missing (ADR-024)
- [ ] Look into the IPTC data of real photos: titles, captions?
- [ ] Check with real exports from Lightroom, Capture One and darktable what they write
- [ ] ADR, if the decisions above need one
- [ ] Implementation, tests, docs (content-model.md, README)
