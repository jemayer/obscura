---
# obscura-58u6
title: 'Build messages as data: one renderer for symbol, indent and spacing'
status: completed
type: task
priority: normal
created_at: 2026-12-27T23:05:58Z
updated_at: 2026-12-27T23:34:24Z
---

Today warnings and notices are finished strings: "⚠ " and the indented second line are baked into the text at about ten places, the reporters add only the blank lines (and the live view its colours), and `npm run validate` prints on its own. Changing the format (see the Build Output convention in CONTRIBUTING.md, obscura-usys) means editing every message.

Idea (maintainer): messages become data, and one renderer does symbol, indent and spacing, e.g.
`{ kind: 'warning' | 'notice' | 'status', text: string, details?: readonly string[] }`

- [x] Message type; one renderer that turns it into lines (symbol per kind, details indented two spaces, one empty line around warnings)
- [x] Split the event type: today 'notice' carries both status lines (image cache) and notices
- [x] Message sites return data instead of strings: gallery folder warnings, image warnings (max_dimension, small source), slug collision, outdated slug, EXIF summary/list, language notice, image cache status
- [x] BuildResult carries messages instead of preformatted strings
- [x] Plain reporter, live view (colours from kind) and validate use the renderer
- [x] Errors: decide whether "✗ Build failed:" + "Caused by:" goes through the same renderer
- [x] Output identical to today (tests pinning exact texts keep passing, plus renderer tests); CONTRIBUTING.md Build Output section points to the renderer

Start after PR #76 (obscura-usys) is merged.

## Summary of Changes

- `src/messages.ts`: `Message { kind, text, details }` (warning, notice, status, error), `renderMessage` (symbol per kind, details indented two spaces) and `MessageLayout` (empty lines: a warning stands as a block, an error gets one before, consecutive notices one before the first, never two in a row).
- One `message` build event replaces `notice` and `warning`; the image cache lines are `status`. `BuildResult.messages` replaces `warnings` and `notices`; `exifWarnings` stays structured.
- Every message site returns a `Message`: gallery folders, image config, small source, slug collision, outdated slug, EXIF summary and list, language notice, image cache, pruned images, port in use.
- Plain reporter, Ink live view and `validate` lay out through `MessageLayout`; errors go through it too (`failureMessage`: `✗ Build failed: …` plus `Caused by:`).
- New `src/reporters/dev.ts`: `npm run dev` shows all end-of-build warnings, like the build, on the first build and on every rebuild.
- Output of build, live view and validate is unchanged, except that the empty line after a warning goes to the warn stream and a failed build prints the error and its cause as one block (approved).
- CONTRIBUTING.md Build Output: messages are `Message`s; never write symbols, indents or empty lines into the text.

Status lines got a symbol too (`→ `), so every message kind starts with one and the text lines up; CONTRIBUTING's Build Output table follows.
