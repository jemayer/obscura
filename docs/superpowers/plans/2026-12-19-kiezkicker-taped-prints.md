# Kiezkicker Taped Prints Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Photos in posts and pages look like prints taped onto the page.

**Architecture:** CSS only, in `themes/kiezkicker/assets/css/style.css`.
It replaces the Kiezkicker photo-card block ("Kiezkicker: photo cards from
{{< photo >}} shortcodes") and adds rules for `p:has(> img)`.

**Spec:** `docs/superpowers/specs/2026-12-19-kiezkicker-taped-prints-design.md`

## Global Constraints

- No change under `src/` or `themes/editorial/`.
- 320px and up, no horizontal scroll, light and Flutlicht, AA for
  captions.
- The image is never transformed or filtered, and the print never
  tilts.
- Ticket obscura-5n5w (bug obscura-3gnx rides along as a todo bean).
  Run the checks before committing; do not push.

## Review Focus

- **Tape at 320px:** it must not cause horizontal scroll (Playwright
  audit).
- **A portrait photo on a short, wide screen:** the height cap keeps it
  within the viewport and centred (CSS test plus screenshot).
- **A plain Markdown image** gets the print, not a caption box (CSS
  test).
- **Dark mode tape is visible:** it uses tokens present in both dark
  blocks (the existing token-sync test plus a new assertion).
- **The old hard border and offset shadow are gone** from the card
  (CSS test).

### Task 1: Taped prints

- [ ] **Step 1: Write the failing test** `it('pastes photos in posts as
  taped prints')` in `test/kiezkicker.test.ts`. It scans the CSS with
  comments stripped.
  - **The card:** the last `.photo-card` rule has `border: 0` and
    `background: none`, and no `var(--kk-shadow)`.
  - **The print:** `.photo-card__image` has `background:
    var(--kk-print)` and a padding.
  - **The tape:** `.photo-card::before` and `::after` have `background:
    var(--kk-tape-strong)`, `clip-path: polygon(` and `rotate:`.
  - **Portraits:** `.photo-card__image img` has `max-height:` and
    `width: auto`.
  - **Width:** the card has `width: fit-content` and `margin-inline:
    auto` (or the equivalent `margin-left`/`margin-right: auto`).
  - **Plain images:** `.post-body p:has(> img) img` has `background:
    var(--kk-print)`.
  - **On phones:** inside `@media (max-width: 60em)`, `.photo-card::before`
    has a smaller `width`.
  - **Tokens:** `--kk-print` and `--kk-tape-strong` are in `:root` and in
    both dark blocks.
- [ ] **Step 2:** Run the test. Expected: FAIL.
- [ ] **Step 3:** Implement the CSS with the values from mock 1.
- [ ] **Step 4:** Run the tests and the full checks: green. Then run the
  Playwright audit and take screenshots of `/blog/polychrome/` and
  `/about/` (with a photo shortcode) at 320, 390, 768, 1280 and 1600,
  light and dark.
- [ ] **Step 5:** Update the docs, the CHANGELOG and the bean, then
  commit:
  `feat(theme): kiezkicker photos in posts as taped prints [obscura-5n5w]`
