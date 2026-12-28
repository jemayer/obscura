---
# obscura-ga14
title: Logo files are copied into every site but no theme uses them
status: todo
type: task
priority: low
created_at: 2026-12-28T15:51:00Z
updated_at: 2026-12-28T15:51:00Z
---

`src/build.ts` (step 12b) copies `site/content/images/logo-light.svg` and `logo-dark.svg` to `dist/assets/images/` and sets the globals `has_logo_light` / `has_logo_dark`. No built-in theme uses them, and no doc mentions them. The example site ships both files. A custom theme may rely on them.

Found in the documentation review (obscura-4n29, F4).

## Todo
- [ ] Decide: remove, or support a logo in the themes and document it
- [ ] If removed: note for theme authors in the changelog
