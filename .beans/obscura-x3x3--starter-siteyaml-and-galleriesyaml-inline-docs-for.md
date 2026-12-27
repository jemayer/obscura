---
# obscura-x3x3
title: 'Starter site.yaml and galleries.yaml: inline docs for beginners'
status: completed
type: task
priority: normal
created_at: 2026-12-27T22:02:27Z
updated_at: 2026-12-27T22:05:48Z
---

The example config copied by `npm run init` should explain itself.

- [x] galleries.yaml: header, slug = folder, unlisted folders ignored, listed:false (not private), post-assets, layout override, optional description/index.md, order
- [x] site.yaml: header with pointer to docs/content-model.md
- [x] site.yaml: comment base_url (incl. sub-path), title, theme (choices), recent_shots_count (default 12)
- [x] site.yaml: comment images.breakpoints / webp_quality; changing image settings re-renders all images
- [x] site.yaml: hero_image example points to a real example photo
- [x] Both: blank lines and section headers between logical blocks
- [x] Values unchanged; checks green

## Summary of Changes

- `examples/default-site/site/config/galleries.yaml`: header explaining folder + entry (unlisted folders are ignored), display order, every field (slug, title, description/index.md, listed incl. "not private, just not linked", layout), a commented `layout: grid` example, and a note on post-assets.
- `examples/default-site/site/config/site.yaml`: header (how comments work, pointer to docs/content-model.md); section headers (Basics, Look, Homepage, Photos: license and credits, Photos: which details to show, Footer: social links, Header: navigation menu, Image processing) with blank lines between settings; new comments for base_url (incl. sub-folder), title, theme choices, recent_shots_count (default 12), breakpoints, webp_quality, and that changing image settings re-renders every image; hero_image example now `usa/l1004811`, a real landscape photo in the example site.
- Parsed values of both files are identical to before. A scratch build with the hero example switched on succeeds and uses that photo.
- The build warning for folders missing from galleries.yaml is ticket obscura-mahy.

- Maintainer request: gallery titles and descriptions are quoted in the starter galleries.yaml, and both headers explain why (a colon stops the build, a # cuts off the rest of the line; checked against the yaml parser). The galleries example in docs/content-model.md is quoted too, with the same note.
