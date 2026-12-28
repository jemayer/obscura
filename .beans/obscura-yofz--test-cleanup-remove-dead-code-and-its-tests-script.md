---
# obscura-yofz
title: 'Test cleanup: remove dead code and its tests, script a plain sidecar session'
status: completed
type: task
priority: low
created_at: 2026-12-28T01:15:07Z
updated_at: 2026-12-28T01:20:09Z
---

Found while reviewing the test suite (2026-12-28): 1042 tests, none skipped or slow, but a little dead code that only tests still use, and one untested flow.

- [x] Remove filterTargets, countByFilter, collectAllTags, collectAllLocations from src/sidecar-edit.ts and their describe blocks in test/sidecar-edit.test.ts. Only the old step-by-step flow used them; since the full-screen editor (#44) both editors use src/sidecar-filters.ts and src/suggestions.ts. buildContextLine stays (sidecar-plain uses it).
- [x] Remove processAllPhotos from src/image-processing.ts (no caller, no test; the build uses processAllPhotosWithCache).
- [x] src/rendering.ts imports getBackLinks from src/crossref.ts instead of its private copy getBackLinkSlugs, so the crossref tests cover the code the build runs; remove getReferencedPhotos and its assertions.
- [x] Remove src/index.ts (only VERSION = '0.1.0', stale, imported nowhere) and "main" in package.json (Obscura isn't a library).
- [x] Scripted test of runPlainEditor (src/sidecar-plain.ts, npm run sidecar -- --plain): replace @clack/prompts with scripted answers (vi.mock) and play through a session, e.g. pick a gallery, edit a title, go to the next photo, quit; check what was written and the result.
- [x] Typecheck, lint, format, full suite green

## Summary of Changes

- Sidecar: removed `filterTargets`, `countByFilter`, `collectAllTags`, `collectAllLocations` and the unused `SidecarFilter` interface from `src/sidecar-edit.ts` (the editors use the one in `src/sidecar-filters.ts`), with their four test blocks.
- Removed `processAllPhotos` from `src/image-processing.ts` (also an item of obscura-dqhl, ticked there).
- Cross-references: `src/rendering.ts` imports `getBackLinks` from `src/crossref.ts` instead of its private copy. `getReferencedPhotos` is gone, and so is the graph's `postToPhotoSlugs` map: it was built but nothing else read it. The test for a post without photos now checks that it leaves no back-links.
- Removed `src/index.ts` (`VERSION = '0.1.0'`, imported nowhere) and `"main"` in `package.json`.
- New `test/sidecar-plain-session.test.ts`: `@clack/prompts` replaced by scripted answers; plays through four sessions (edit a title, move on, edit tags with an existing spelling; undo the only edit; a sidecar that can't be written; cancel at the gallery question). An unscripted question fails the test instead of hanging. Checked by breaking the editor six ways (next skips a photo, tags keep their case, undo writes nothing, always "changed", failed save not reported, cancel ignored): a test fails each time.
- Suite: 1030 tests (16 tests of removed code gone, 4 new).
