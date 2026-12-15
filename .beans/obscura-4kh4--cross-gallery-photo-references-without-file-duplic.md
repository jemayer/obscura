---
# obscura-4kh4
title: Cross-gallery photo references without file duplication
status: todo
type: epic
priority: normal
created_at: 2026-09-26T15:43:53Z
updated_at: 2026-09-26T15:58:03Z
---

One photo should be able to appear in several galleries without the file being
copied: a frame from `usa-2026` that also belongs in `street-photography` shows
up in both grids, is processed once, occupies one set of WebP variants, and has
exactly one permalink.

## Approach: filesystem pointer files (option D)

A gallery folder may contain **reference files** alongside real photos:

```
site/content/photos/street-photography/
├── index.md
├── brooklyn-bridge.ref.yaml     → ref: usa-2026/brooklyn-bridge
├── shinjuku-crossing.ref.yaml   → ref: tokyo-2025/shinjuku-crossing
└── my-own-shot.jpg + .yaml      ← real photos live here too
```

```yaml
# brooklyn-bridge.ref.yaml
ref: usa-2026/brooklyn-bridge
```

This keeps Obscura's existing invariant that **the directory is the gallery** —
`ls street-photography/` tells you what is in it, with no config file to
cross-check and no sidecars to grep. It is also the model real photo software
uses: in Lightroom, Bridge and Apple Photos a collection is a list of pointers
and the file has exactly one home.

Alternatives considered and rejected: a `also_in:` field in the photo's own
sidecar (membership scattered, invisible from the gallery), an `include:` list in
`galleries.yaml` (duplicates directory semantics in config), promoting a tag to a
gallery (conflates a fact about a photo with an editorial choice), and symlinks
(two slugs, two permalinks, images processed and stored twice, poisons bare-slug
shortcodes with a new ambiguity error).

## Rules

- **`.ref.yaml` suffix is explicit.** Not inferred from "a `.yaml` with no image
  beside it" — an explicit suffix survives someone deleting the sibling photo.
- **A ref never overrides metadata.** One photo, one canonical page, one set of
  metadata. Per-context titles or captions would reopen the duplicate-content
  problem this design exists to avoid.
- **Home gallery = the directory holding the file.** It owns the canonical URL
  `/photography/<home-gallery>/<photo>/`. Guest appearances link there.
- **A malformed `ref:` is a hard error**, matching the shortcode policy in
  CLAUDE.md. A *dangling* ref depends on context: a hard error when the target
  gallery has photos but not this one, a warning when that gallery is empty —
  because ADR-011 gitignores originals while refs are committed, so a fresh
  clone has no images and every ref dangles.
- **The build never deletes a ref file.** Pruning during a build would erase a
  user's curation in a fresh clone. Cleanup is a separate opt-in command.
- **Borrowed photos interleave by capture date**, via the existing date-descending
  sort in `src/gallery.ts:59`. No new ordering mechanism.

## Why cycling works for free

The PhotoSwipe lightbox is built per-grid from the DOM at click time
(`themes/editorial/assets/js/lightbox.js:42`), so the sequence is just the DOM
order of `.gallery-item` within the enclosing `.gallery-grid`. A borrowed photo is
an ordinary tile: cycling through Street Photography walks *its* sequence
including the borrowed frames, cycling through USA 2026 walks *its* sequence, the
two are independent, and closing returns to whichever grid was opened. No code.

Variants are shared, so both galleries serve the same
`assets/images/usa-2026/brooklyn-bridge-2400w.webp` — no duplicate bytes, and a
browser-cache hit when a visitor meets the photo in the second gallery.

## Constraint for future work

The photo detail page is rendered **once**, so it cannot know which grid a visitor
arrived from. If prev/next sibling navigation is ever added to the photo page, it
must follow the **home** gallery's order. Do not design it around the referring
gallery — a static page has no way to know it.

## Children

1. ADR for the pointer-file decision (write first, per CLAUDE.md).
2. Canonicalize photo URLs on `photo.slug` — a behaviour-preserving refactor that
   fixes a latent wrong-gallery URL bug and is a prerequisite for the rest.
3. `.ref.yaml` loading, membership, the honest membership line on the detail page,
   and the user documentation.
