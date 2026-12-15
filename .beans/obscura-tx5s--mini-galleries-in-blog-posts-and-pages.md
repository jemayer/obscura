---
# obscura-tx5s
title: Mini galleries in blog posts and pages
status: todo
type: feature
priority: normal
created_at: 2026-10-04T11:49:04Z
updated_at: 2026-10-07T18:46:25Z
---

## Problem

Markdown content (blog posts, pages, the homepage intro) can embed photos only
one at a time, through `{{< photo "slug" >}}` (`src/markdown.ts:23`). Each
shortcode renders as a standalone `.photo-card` that links to the photo's page
(`renderPhotoCard`, `src/rendering.ts`). There is no way to show a set of
photos side by side, the lightbox never opens on post content (it only binds to
`.gallery-grid`, `themes/editorial/assets/js/lightbox.js:23`), and a post about
a trip ends up as a long vertical stack of single cards.

## Goal

A **mini gallery** block that places a hand-picked set of photos into Markdown
content as a small gallery grid:

```markdown
{{< gallery layout="masonry" >}}
{{< photo "brooklyn-bridge" >}}
{{< photo "usa-2026/times-square" >}}
{{< photo "shinjuku-crossing" >}}
{{< /gallery >}}
```

## Decisions (agreed 2026-10-04)

- **Block syntax.** `{{< gallery >}}` … `{{< /gallery >}}` wrapping ordinary
  `photo` shortcodes, one per line, so slug resolution (bare vs.
  `gallery/photo`, ADR-009) stays the same as for single photos.
- **Layout:** `layout="grid"` or `layout="masonry"` (`GalleryLayout`,
  `src/types.ts:59`). If omitted, falls back to `site.gallery_default_layout`.
- **No layout toggle for visitors.** The author's choice is final.
- **Author order.** Photos appear in the order written, with no date sort.
- **Width:** the same breakout as single photo cards (`max-width: 57rem`, wider
  than the text column, `style.css:917`), so a mini gallery and a single card
  line up visually.
- **Repeats allowed.** The same photo can appear as a single card and inside a
  mini gallery in one post. Back-links are already de-duplicated
  (`src/crossref.ts:10`).
- **Markup is built in TypeScript**, next to `renderPhotoCard`, not in a theme
  template. The Nunjucks loader has a single search path, the active theme's
  templates (`src/rendering.ts:44`), with no fallback to the built-in theme.
  A new partial would therefore break every custom theme that lacks it.
  Custom themes style mini galleries with CSS only.
- **One photo falls back to a single photo card.** A gallery block with exactly
  one photo renders as an ordinary `.photo-card`, and `layout` is ignored. An
  empty block is a hard error.
- **Tiles match gallery tiles:** same hover overlay (title/location) and the
  same responsive column behaviour.
- **Not in scope:** embedding a whole gallery (`from="usa-2026"`) or a subset
  of one.

## Implementation note: where shortcodes are parsed

ADR-005 chose remark so that shortcodes would be handled as AST nodes. The
current code does not do that: `replaceShortcodes` runs regexes over the
**rendered HTML** and has to undo remark's entity encoding (`&quot;`, `&#x3C;`)
and `<p>` wrapping. That works for a one-line shortcode but not for a block
spanning several lines, which remark turns into one paragraph with soft line
breaks, or several paragraphs if there are blank lines.

Plan: handle `photo` and `gallery` shortcodes in a remark plugin, as ADR-005
already specifies. That brings the code in line with the existing decision and
needs no new ADR, only a short note in ADR-005. The plugin owns extraction
(`referencedPhotos`), validation (hard errors), and emits placeholder nodes that
rendering fills in with cards/grids.

## Rules

- **Errors are hard, as for single photos** (CLAUDE.md error policy): a missing
  or ambiguous slug, an unknown `layout` value, an unknown parameter, an
  unclosed or nested `{{< gallery >}}`, or an empty gallery all fail the build.
- **Cross-references:** every photo in a mini gallery appears in the post's
  `referencedPhotos`.
- **OG image:** the first referenced photo, whether in a card or a gallery, is
  still the post's social preview.
- **Code blocks are left alone,** so the docs can show the syntax literally.
- **Available in all Markdown content.** The plugin lives in `renderMarkdown`
  (`src/markdown.ts:145`), so `photo` and `gallery` work in blog posts, pages,
  the homepage intro, gallery `index.md` and the gallery-index `index.md`. The
  last two never had shortcode replacement; they get it as a side effect. The
  slug index is built (`src/gallery.ts:76`) before any Markdown is loaded
  (`src/build.ts` steps 6b–8), so nothing needs reordering.
- **Lightbox:** each mini gallery is its own `.gallery-grid`, so cycling stays
  inside it. `lightbox_display_fields` is respected.

## Compatibility (no breaking change for valid content)

Moving to remark must keep the rendered card markup identical. Points to watch:

- **Inline shortcodes.** The current regex also replaces a shortcode in the
  middle of a sentence. The plugin must keep doing that, not just handle
  shortcodes that sit alone in a paragraph.
- **Pages and the homepage are lenient today.** Only blog posts validate slugs
  (`src/markdown.ts:179`). On pages and the homepage, a missing slug silently
  renders `<!-- photo not found -->` and an ambiguous bare slug silently picks
  the first match. **Decision (2026-10-04): hard errors everywhere**, matching
  the CLAUDE.md policy. This is a deliberate behaviour change: a site with a
  broken reference on a page now fails with a clear message. Call it out in the
  commit message and docs.
- **`loadHomepageContent` swallows every error** (bare `catch {}`). Narrow it to
  ENOENT, otherwise shortcode errors would make the homepage intro silently
  disappear.
- **Shortcodes without spaces can be parsed as HTML.** `{{<gallery>}}` and
  `{{</gallery>}}` contain `<gallery>` / `</gallery>`, which remark reads as
  inline HTML nodes, not text. The plugin must recognise shortcodes in both
  `text` and `html` nodes (test both spellings).
- **Block layout in the AST.** Lines without blank lines between them become one
  paragraph (text with `\n`); blank lines split the block into sibling
  paragraphs. The plugin must collect everything between the opening and
  closing tag across siblings.
- **Text inside `<pre>`/`<code>`** must stay literal, which remark gives for free.
- **The layout script is page-global** (`themes/editorial/templates/base.html:128`).
  `applyLayout` forces one layout onto *every* `.gallery-grid` on the page,
  taken from the visitor's saved toggle choice (localStorage) or the first grid's
  `data-default-layout`. Without a change, a post with a grid and a masonry mini
  gallery would show both the same way, and a visitor's toggle choice from a
  gallery page would override the author's layout. Mini galleries need a
  fixed-layout marker (e.g. `data-layout-fixed`) that the script respects
  per grid, and masonry measuring must still run on them. This also matters for
  a mini gallery inside a gallery page's `index.md`, where the toggle is shown.

## Out of scope

- Context captions (obscura-at7v, follow-up).
- Moving cards/tiles into theme partials (needs a fallback template loader first; the tile markup is already copied in `gallery.html`, `homepage.html`, `tag.html`, `location.html`).
- Back-links from photo pages to *pages* (only posts feed the cross-reference graph today).
- Site recovery (`src/recover/photo-shortcodes.ts`) emitting gallery shortcodes.
- The story / photo-essay content type itself (obscura-e8vp), which should reuse
  this.

## Tasks

- [ ] Golden tests that pin today's `photo` card output (inline and standalone) before the refactor
- [ ] remark plugin for `photo` + `gallery` shortcodes, replacing the HTML regex in `src/rendering.ts`; note in ADR-005
- [ ] Hard-error validation and `referencedPhotos` extraction from gallery blocks
- [ ] TS helper for the mini gallery grid + tiles, mirroring the `.gallery-item` markup and `data-pswp-*` attributes of `gallery.html`
- [ ] One-photo block renders as a photo card
- [ ] Render shortcodes in all Markdown content (posts, pages, homepage, both gallery `index.md` kinds); remove `replaceShortcodes`
- [ ] Layout script: per-grid fixed layout for mini galleries, never overridden by the toggle or localStorage
- [ ] Hard errors for invalid shortcodes in all Markdown content
- [ ] `npm run validate` (`src/validate.ts`, posts only today): check shortcodes in all Markdown content
- [ ] CSS: mini gallery breakout width matching `.photo-card`
- [ ] Verify lightbox scoping with several mini galleries on one page
- [ ] Tests: parsing, error cases, rendering, cross-references, repeats
- [ ] Docs: `docs/content-model.md` shortcode section, example post in `examples/default-site/`

## Notes from code review (2026-10-07)

A qwen3.6 code review flagged the split between the load-time regex and the render-time regex. I reproduced it with real builds against the example site, and the plan above covers nearly all of it. Two additions:

- **Inline shortcodes produce invalid HTML today.** A shortcode in the middle of a sentence renders `<p>Inline: see <div class="photo-card">…`, i.e. a `<div>` inside a `<p>`, which the browser auto-closes and splits apart. Since inline shortcodes must keep working (see Compatibility), the plugin should split the paragraph around the card (text before / card / text after) instead of nesting it.
- **Add two regression tests** for bugs that exist today:
  - a post with `{{< photo "nonexistent" >}}` inside a fenced code block currently **fails the build** (`Photo not found`), because `extractShortcodes` runs on raw Markdown. It must build and show the syntax literally.
  - a shortcode inside inline code (``{{< photo "x" >}}``) is currently counted in `referencedPhotos` (cross-references, OG image). It must not be.
