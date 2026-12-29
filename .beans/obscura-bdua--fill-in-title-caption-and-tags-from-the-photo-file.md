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

Needs ExifReader (obscura-ea52), which reads both formats. Tried on 2026-12-29: title and keywords were read from generated JPEG, WebP and TIFF files, but not from a PNG.

## To decide

- [ ] Which fields: title, caption, tags; also location, photographer and license?
- [ ] Only for new sidecars? Existing ones are never changed by the build (ADR-010)
- [ ] Always, or only if wanted? Keywords can be many, or not meant for the public (names of people, for example), and each tag gets a page. Look for a way without a new setting first (PRD, "Design Principles")
- [ ] XMP before IPTC if both are there and differ?
- [ ] Hierarchical keywords ("Places|Berlin"): last part only, or leave out?

## Todo

- [ ] Check with real exports from Lightroom, Capture One and darktable what they write
- [ ] ADR, if the decisions above need one
- [ ] Implementation, tests, docs (content-model.md, README)
