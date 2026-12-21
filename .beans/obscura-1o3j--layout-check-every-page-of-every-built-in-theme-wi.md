---
# obscura-1o3j
title: 'Layout check: every page of every built-in theme without sideways overflow at all widths'
status: draft
type: feature
priority: deferred
created_at: 2026-12-21T17:50:04Z
updated_at: 2026-12-21T18:08:40Z
---

## Problem

Themes must work at every width from 320px (see the responsive rule in the theming guide), but nothing checks it. Breakage between the "desktop" and "phone" layouts goes unnoticed: a test on the Newspaper spread mock found the gallery heading overflowing at 768px, right between the two layouts it was designed for. Manual screenshot rounds catch some of this once, while a theme is built, and never again.

## Proposal

An automated check, run in CI, for every built-in theme (found through `builtinThemes()`, so new themes are covered without writing a test):

- Build the test site with the theme, serve `dist/` locally.
- Open every page (every sitemap URL plus the 404) in a headless browser at 320, 375, 414, 600, 768, 900, 1024, 1180, 1280, 1440 and 1920px wide, plus a phone held sideways (844×390), in the light and the dark mode.
- Fail when the page scrolls sideways, naming the page, the width, the mode and the element(s) sticking out.
- Optional: save screenshots to a folder (env var) for looking at, not for comparing.

## Decide in an ADR first (ADR-021)

- Browser library: Playwright with Chromium only is the obvious candidate (already used ad hoc for screenshots); Vitest's browser mode as alternative.
- Where it runs: inside `npm test` or a separate `npm run test:layout`; how it behaves when no browser is installed locally (skip with a clear message locally, never skip in CI).
- CI: a separate "Layout" job, visible but not required at first (decided 2026-12-21).
- How a theme fixes a failure, and how CONTRIBUTING and the theming guide describe the check.

## Todo

- [ ] ADR-021
- [ ] The check, with a test that it fails on a page that overflows
- [ ] CI: separate "Layout" job (Node 26, UTC), visible but not required (ADR-021)
- [ ] Fix whatever Editorial and Kiezkicker fail
- [ ] Docs: theming guide (rules every theme must follow, shared checks), CONTRIBUTING (how to run it), changelog

## Out of scope

Visual regression (comparing screenshots), accessibility audits, performance budgets. Worth separate tickets if wanted.

## Later

After a few pull requests without false alarms, add "Layout" to the required checks of the "Protect Main" ruleset (GitHub settings) and add an addendum to ADR-021.

## Parked (2026-12-21)

Built and then dropped on the maintainer's call: it grew into a small visual-testing framework (Playwright, an overflow detector with its own tests, a long-content fixture, grouped reports, a separate CI job). Visual tests are to be thought about later, as a whole, not as this one check.

What the attempt showed, for whoever picks this up:

- Editorial and Kiezkicker pass at every width with the test fixture, but not with long content (a long site title, long German compound words as gallery, post and photo titles, a long tag, a long URL on the about page). On phones, the photo page (title, caption, metadata), the post title, Kiezkicker's contents list, tag names and the about page stick out sideways.
- Editorial uses system fonts, so text widths in CI (Linux) differ from a Mac; a required check would risk false alarms. That was why the CI job was planned as visible but not required.
- A plain check (`scrollWidth` against the window width per page and width) is enough to catch overflow; naming the culprit is the expensive part.
