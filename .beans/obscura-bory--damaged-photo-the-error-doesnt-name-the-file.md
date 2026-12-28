---
# obscura-bory
title: 'Damaged photo: the error doesn''t name the file'
status: todo
type: bug
priority: normal
created_at: 2026-12-28T21:32:27Z
updated_at: 2026-12-28T21:32:27Z
---

A photo that sharp cannot read (damaged, or not an image despite its extension) stops the build with only:

```
✗ Build failed: Input file contains unsupported image format
```

The file is not named, so in a large gallery it has to be searched for.

Reproduce: `echo junk > site/content/photos/sample/bad.jpg`, then build. Found while working on obscura-f9m9.

## Todo
- [ ] Name the file, with its path from the project folder, and say what to do (export it again)
- [ ] Check whether `validate` can find it too
- [ ] Tests and docs (cli.md, "Common Errors")
