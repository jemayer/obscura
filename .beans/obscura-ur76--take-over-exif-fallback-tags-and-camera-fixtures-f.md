---
# obscura-ur76
title: Take over EXIF fallback tags and camera fixtures from PR 3
status: draft
type: feature
created_at: 2026-12-29T18:37:01Z
updated_at: 2026-12-29T18:37:01Z
---

## Idea

What is left of Eastern-Dream's PR 3 (https://github.com/jemayer/obscura/pull/3) after the switch to ExifReader (obscura-ea52). Asked on 2026-12-29 in the PR whether they want to contribute it in a smaller PR, or whether we may take it over with credit. Wait for the reply.

## Todo

- [ ] Photographer: fall back from `Artist` to the owner name of the camera; XMP `creator` and IPTC `Byline` only if we read those groups at all (see obscura-bdua)
- [ ] Lens: ignore placeholders (`0.0 mm f/0.0`, `65535mm`, `----`, `300 mm f/--`); if the name is missing, use the lens data: ExifReader's description of `LensSpecification` is already "24-70 mm f/2.8"
- [ ] ISO: the newer sensitivity tags, if `ISOSpeedRatings` is missing
- [ ] Aperture and shutter speed: the APEX values (`ApertureValue`, `ShutterSpeedValue`) if `FNumber` or `ExposureTime` is missing. ExifReader converts them, but exactly: "2.83" and "1/256", not f/2.8 and 1/250
- [ ] Not `FocalLengthIn35mmFormat` as focal length: it means something else (review of 2026-12-11)
- [ ] Nine camera fixtures with documented origin (CC0). Read by ExifReader with the same values as before; check the Leica licence, as asked in the review
- [ ] Test with a real WebP export from darktable
- [ ] Docs: content-model.md
