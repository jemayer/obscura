---
# obscura-bory
title: 'Damaged photo: the error doesn''t name the file'
status: completed
type: bug
priority: normal
created_at: 2026-12-28T21:32:27Z
updated_at: 2026-12-28T22:17:15Z
---

A photo that sharp cannot read (damaged, or not an image despite its extension) stops the build with only:

```
✗ Build failed: Input file contains unsupported image format
```

The file is not named, so in a large gallery it has to be searched for.

Reproduce: `echo junk > site/content/photos/sample/bad.jpg`, then build. Found while working on obscura-f9m9.

## Todo
- [x] Name the file, with its path from the project folder, and say what to do (export it again)
- [x] Check whether `validate` can find it too
- [x] Tests and docs (cli.md, "Common Errors")

## Summary of Changes

The build names the photo it can't decode, gives sharp's reason and says what to do (`UnreadablePhotoError` in `src/image-validation.ts`). Other errors, such as a full disk, keep their own message. `validate` names every file that is no image; it reads only the file headers to stay fast, so a photo that is cut off is found by the build only.
