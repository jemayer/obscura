---
# obscura-t1su
title: 'Sidecar editor: PageUp/PageDown switch photos from inside a field'
status: completed
type: feature
priority: normal
created_at: 2026-12-27T16:19:26Z
updated_at: 2026-12-27T16:30:09Z
---

GitHub issue #69 (Denyerec): when tagging hundreds of photos, switching to the next photo means Esc to the list, ↓, then Tab back to the field.

In any field (title, location, caption, tags, license), PageUp/PageDown move to the previous/next photo and keep the same field focused.

- [x] PageUp/PageDown in text, tag and license fields move one photo; the focused field stays
- [x] A half-typed tag is kept (committed) before switching, as Tab does
- [x] The current photo is saved on switch (as move() already does); at the first/last photo nothing happens
- [x] The photo list keeps PageUp/PageDown = jump 10 photos
- [x] Key bar: PgUp/PgDn hint in field and tags contexts
- [x] Tests; docs (docs/sidecar-editor.md)

Out of scope for now (maintainer decision): fallback shortcuts for keyboards without PageUp, and copy-previous (p) from inside fields.

## Summary of Changes

- PgUp/PgDn in the title, location, caption, tag and license fields move to the previous/next photo and keep that field focused (new Navigate values previous-photo / next-photo, handled by the app's move(), which saves the photo left).
- The tag field keeps a half-typed tag before switching, as Tab does.
- The photo list keeps PgUp/PgDn = ten photos.
- Key bar hint in field and tags contexts; docs/sidecar-editor.md updated; tests in test/tui-sidecar-app.test.tsx and test/tui-components.test.tsx.
