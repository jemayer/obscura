---
# obscura-99jx
title: 'Config error messages: missing galleries.yaml and YAML errors don''t say what to do'
status: todo
type: bug
created_at: 2026-12-28T16:40:39Z
updated_at: 2026-12-28T16:40:39Z
---

Found while writing Common Errors (obscura-4n29).

**1. Missing `galleries.yaml`** ends in a raw system error:

```
✗ Build failed: ENOENT: no such file or directory, open '…/site/config/galleries.yaml'
```

A missing `site.yaml` already explains itself (`loadSiteConfigWithNotices` in `src/config.ts`); `loadGalleryConfigWithWarnings` has no such check.

**2. A YAML error doesn't name its file.** `title: Foo: Bar` in `site.yaml`, `galleries.yaml` or a post's frontmatter gives:

```
✗ Build failed: Nested mappings are not allowed in compact mappings at line 1, column 8:
```

In a post, the line is counted within the frontmatter, not the file. `npm run validate` names the config file, but for posts and pages only the group.

Broken YAML in sidecars is a separate bug: obscura-fqlw.

- [ ] Missing `galleries.yaml`: say which file is missing and how to create it
- [ ] YAML errors in `site.yaml`, `galleries.yaml`, posts and pages name the file, with the right line, and hint at double quotes for a colon
- [ ] Same messages in `build`, `dev` and `validate`
- [ ] Tests
- [ ] Shorten the entries in `docs/cli.md`, Common Errors, and the paragraph below the table
