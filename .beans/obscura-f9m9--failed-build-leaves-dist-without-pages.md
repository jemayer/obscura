---
# obscura-f9m9
title: Failed build leaves dist/ without pages
status: completed
type: bug
priority: high
created_at: 2026-12-28T21:28:24Z
updated_at: 2026-12-28T21:30:13Z
---

The build deletes the old pages in `dist/` before it checks the content. After a failed build (one wrong photo shortcode is enough) no HTML is left. Deploying anyway, e.g. pasting `npm run build` and `rsync --delete` as two lines, takes the live site offline.

Found in the documentation check, 2026-12-28.

## Todo
- [x] Check theme and navigation before anything is deleted
- [x] Normal build: clear the old pages only after image processing
- [x] `--clean`: wipe just before image processing
- [x] Tests
- [x] Docs: `&&` between build and deploy everywhere, and why; CLI reference

## Summary of Changes

The build checks theme, content and menu links first. A normal build clears the old pages only after image processing; `--clean` wipes just before it. test/keep-dist.test.ts covers five kinds of failure. Deploy examples join build and deploy with `&&`.

Still possible: a template error while rendering leaves `dist/` incomplete, and so does a photo that cannot be processed with `--clean`. Both are documented.
