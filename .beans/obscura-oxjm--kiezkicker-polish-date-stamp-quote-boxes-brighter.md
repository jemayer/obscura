---
# obscura-oxjm
title: 'Kiezkicker polish: date stamp, quote boxes, brighter Flutlicht'
status: in-progress
type: task
priority: high
created_at: 2026-12-19T00:50:01Z
updated_at: 2026-12-19T08:18:50Z
---

Follow-up polish for the Kiezkicker theme on branch `feat/kiezkicker-theme` (pushed, no PR yet; parent work: obscura-fbhy). Continue there and push when done; still no PR until the maintainer asks.

## 1. Date stamp on the index card (detail view)

On the photo page (e.g. /photography/sample/sample-02/) the red date stamp on the "Karteikarte · Foto" card sits a bit too low, and there is a big gap between the card header (red rule) and the first row (Date).

- CSS: `themes/kiezkicker/assets/css/style.css`, `.kk-card .kk-stamp` and its `@container kk-card (min-width: 22rem)` variant (absolute, `top: 1rem; right: 1rem`), `.kk-card__title` (margin-bottom 1rem), `.kk-card .photo-meta`, and the card's ruled background (red rule at 2.65rem, lines from 2.9rem every 1.6rem).
- Template: `themes/kiezkicker/templates/photo.html` (stamp sits before `ul.photo-meta` inside `.kk-card`; below the container threshold it is a block, which is likely what pushes the rows down).
- Keep: stamp fully on the card (no overflow), no collision with the "FOTO" heading (sweep 320-1600px), rows on the blue ruled lines, card top aligned with the title (see the `--kk-detail-title-size` offset), straight card (no tilt).

## 2. Quote boxes look like they have an empty last line

Blockquotes in posts and pages look as if they end with an empty line: probably the bottom margin of the last paragraph inside, or uneven padding.

- CSS: `.post-body blockquote, .page-body blockquote` (editorial base around line 871 and the Kiezkicker override around line 3129).
- Likely fix: `blockquote > :last-child { margin-bottom: 0 }` and/or symmetric padding. Check single- and multi-paragraph quotes and quotes with a citation.

## 3. Flutlicht (dark mode) a tiny bit brighter

Dark mode could be a little lighter overall.

- Tokens: `:root[data-theme="dark"]` and the `@media (prefers-color-scheme: dark)` block (keep both in sync): `--kk-paper` #1b1611, `--kk-paper-light` #2a221b, plus the new desk `--kk-desk` #0c0907 and sheet shadow.
- Keep WCAG AA: re-run the contrast audit (small text >= 4.5:1, `--kk-red-text` #ff5263 on paper, ink-dim, stickers, labels). The desk must stay darker than the sheet.

## Checks for all three

- Failing test first where it can be tested statically (test/kiezkicker.test.ts)
- `npm run typecheck && npm run lint && npm run format:check && npm test`
- Playwright audit against the dev server (scratch scripts are gone after a reboot: re-create if needed) at 320, 375, 768, 1024, 1280, 1600px, light and Flutlicht
- Update docs/theming.md or CHANGELOG only if something user-visible beyond polish changes

## Todo
- [x] Date stamp: higher, smaller gap between card header and first row
- [x] Quote boxes: no empty-looking last line
- [x] Flutlicht slightly brighter, contrast still AA
- [x] Checks, audit, commit with [this ticket ID]
- [ ] Push the branch (when the maintainer asks)
