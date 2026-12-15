---
# obscura-xo8s
title: 'ADR: filesystem pointer files for cross-gallery photo membership'
status: todo
type: task
priority: normal
created_at: 2026-09-26T15:44:17Z
updated_at: 2026-09-26T15:44:17Z
parent: obscura-4kh4
---

Record the decision to express cross-gallery photo membership as `.ref.yaml`
pointer files in the guest gallery's directory, before implementing it (CLAUDE.md
requires an ADR ahead of a significant technical choice).

## Content

- **Context:** a photo can belong in more than one gallery, but copying the file
  means two slugs, two permalinks, two runs through sharp and two copies of every
  WebP variant in `dist/`.
- **Decision:** a gallery directory may contain `<name>.ref.yaml` files holding a
  single `ref: <gallery>/<photo>` key. The referenced photo joins that gallery's
  `photos` array as the *same* `Photo` object. Refs carry no metadata.
- **Alternatives:** `also_in:` in the photo's sidecar; `include:` in
  `galleries.yaml`; promoting a tag to a gallery; symlinks. Record why each was
  rejected (see the parent bean).
- **Consequences:** the directory stays the single source of truth for gallery
  composition; membership is visible from `ls`; one canonical permalink per photo;
  zero extra image processing; aggregations must de-duplicate by `photo.slug`; and
  a photo detail page cannot offer prev/next based on the referring gallery.

## Relationship to ADR-009

ADR-009 frames slugs as "one file, one path, one slug" and treats moving a photo
between galleries as slug-breaking. That still holds — this ADR does not change
slug derivation. What changes is that **gallery membership is no longer implied by
the slug**: a photo's slug names its home, not the complete set of galleries it
appears in. Add a short forward-reference note to ADR-009 pointing at the new ADR
so the two are not read in conflict.

## Todo

- [ ] Write `docs/adr/ADR-017-cross-gallery-references.md` in the style of the existing ADRs (Date, Status, Context, Decision, Consequences)
- [ ] Add a forward-reference note to `docs/adr/ADR-009-slug-namespacing.md`
- [ ] Commit
