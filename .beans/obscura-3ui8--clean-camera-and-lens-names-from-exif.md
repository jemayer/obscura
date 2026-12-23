---
# obscura-3ui8
title: Clean camera and lens names from EXIF
status: completed
type: bug
priority: normal
created_at: 2026-12-23T12:55:59Z
updated_at: 2026-12-23T12:57:47Z
---

Some makers write their company name as the EXIF Make, so camera names repeat it: "LEICA CAMERA AG LEICA Q2", "RICOH IMAGING COMPANY, LTD. RICOH GR III". Lenses from some sources read "58.0 mm". The camera name is copied into the sidecar once, and the sidecar wins over EXIF, so existing sidecars keep the long form.

Decided with the maintainer (2026-12-23): fix in core, for new and existing sidecars, without rewriting YAML files. Capitals stay as the camera reports them; iPhone lens names stay as Apple writes them; scanners and "Screenshot" stay.

- [x] One function that drops company suffixes and repeated brands (Leica, Ricoh, Nikon, Olympus, Pentax under Ricoh, OM Digital Solutions)
- [x] New sidecars get the clean name from EXIF
- [x] Existing sidecars: cleaned when building and in the sidecar editor's EXIF line
- [x] Lens: "58.0 mm" → "58 mm", "17.0-70.0 mm" → "17-70 mm"
- [x] Docs and changelog

## Summary of Changes

- New src/camera-names.ts: cameraName(make, model) for EXIF, tidyCamera() for names stored by older builds, tidyLens() for "58.0 mm".
- Used in EXIF reading (new sidecars), mergeMetadata (the site) and the sidecar editors' EXIF line. YAML files are not rewritten.
- Checked against the maintainer's site: 4 camera names and 3 lens names change, the other 40 distinct values stay.
- Docs: content-model.md "Camera and lens names"; CHANGELOG entry.
