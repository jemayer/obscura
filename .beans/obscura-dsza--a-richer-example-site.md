---
# obscura-dsza
title: A richer example site
status: completed
type: feature
priority: normal
created_at: 2026-12-26T13:49:33Z
updated_at: 2026-12-26T15:00:39Z
---

Spec: docs/superpowers/specs/2026-12-26-richer-example-site-design.md (approved 2026-12-26). Plan: docs/superpowers/plans/2026-12-26-richer-example-site.md.

- [x] Guard test: example photos all rights reserved, no GPS
- [x] usa gallery: 8 photos resized, EXIF without GPS, sidecars, index.md
- [x] Captions for all 14 photos, sample sidecars with photographer and license
- [x] 3 new posts, welcome.md updated
- [x] Contact mail jens@obscura.md
- [x] README and examples/default-site/PHOTOS-LICENSE.md: photos all rights reserved (LICENSE stays pure MIT for GitHub's license detection)
- [x] Init + build check in all three themes

## Summary of Changes

- New gallery `usa` (8 of the maintainer's photos from Wyoming and New York): 1600 px, 214–483 KB each, 2.75 MB in total; camera EXIF kept plus Artist and Copyright, no GPS.
- Titles, captions and tags for the new photos; photographer and `license: all-rights-reserved` on all 14 example sidecars.
- Three new posts (Wyoming, Then New York; Hamburg in Black and White; Why Every Photo Deserves a Caption), welcome post and gallery intros with the © note, contact address jens@obscura.md.
- `examples/default-site/PHOTOS-LICENSE.md` and a README line: the example photos are all rights reserved, not MIT. LICENSE stays pure MIT so GitHub still detects it.
- Guard test `test/example-site.test.ts`: license and photographer on every example sidecar, no GPS in any example photo, the usa gallery's count and size.

- sample-04 ("Antifa Area") replaced with the Hemisfèric in Valencia (1600 px, no GPS), so the showcase stays apolitical; the kiezkicker lightbox test fixture uses "Spiral" instead.

- Retagged so each tag on the tags page has its own thumbnail (newest photo per tag): Fire Escapes without travel, From Rockefeller Center without cityscapes, First Light without nature, Spiral and Don't look up! without abstract, the self-portrait without people and cameras. Welcome post: new item 3, try the other themes.

- The 9 new example photos (usa and sample-04) at most 1600 px, JPEG quality 75 (mozjpeg), 2.4 MB in total. The 5 older samples stay as committed at 2048 px: git keeps old versions, so shrinking them would make a full clone bigger. The guard test checks size and dimensions of the new photos.

- Example site footer: GitHub social link to the Obscura repository; the homepage link follows with a new platform (see the 'obscura' platform ticket).
