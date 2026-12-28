---
# obscura-99jx
title: 'Config error messages: missing galleries.yaml and YAML errors don''t say what to do'
status: completed
type: bug
priority: normal
created_at: 2026-12-28T16:40:39Z
updated_at: 2026-12-28T17:30:23Z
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

- [x] Missing `galleries.yaml`: say which file is missing and how to create it
- [x] YAML errors in `site.yaml`, `galleries.yaml`, posts and pages name the file, with the right line, and hint at double quotes for a colon
- [x] Same messages in `build`, `dev` and `validate`
- [x] Tests
- [x] Shorten the entries in `docs/cli.md`, Common Errors, and the paragraph below the table

## Summary of Changes

- `src/yaml-errors.ts`: `parseYamlFile` turns a YAML error into one that names file and line, with the double-quotes hint for a colon. Used for `site.yaml`, `galleries.yaml`, posts and pages; sidecars share the same formatting.
- A missing `galleries.yaml` is reported by name, with an example entry.
- `ErrorWithDetails` (`src/messages.ts`) carries the extra lines, so `build`, `dev`, `validate` and `sidecar` all show the same message.
- Common Errors in `docs/cli.md` updated.
