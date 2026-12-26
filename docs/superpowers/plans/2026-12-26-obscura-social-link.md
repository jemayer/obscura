# Social Link Platform `obscura` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A social link platform `obscura` with the Obscura mark, used by the example site to link to https://obscura.md.

**Architecture:** One more platform in the existing fixed list: type, config check, the icon in each theme's social-icons partial, recover's host mapping. The partial sets `rel="noopener"` for `obscura` and keeps `rel="me noopener"` for all others.

**Tech Stack:** TypeScript, Nunjucks templates, Vitest, cheerio (tests).

**Spec:** `docs/superpowers/specs/2026-12-26-obscura-social-link-design.md`

**Ticket:** obscura-q32t. Commit only when the maintainer says so.

## Global Constraints

- Platform name: `obscura`.
- Icon, verbatim: `<svg class="social-links__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5 3 21h18z" fill="currentColor" opacity=".6"/><circle cx="12" cy="5" r="2.8" fill="currentColor"/></svg>`
- `rel="noopener"` for `obscura`; `rel="me noopener"` unchanged for every other platform.
- All three themes: editorial, kiezkicker, newspaper.

## Review Focus

1. A theme rendering the obscura link without its icon (empty `<a>`) → test renders each theme's partial and expects the svg. (Task 2)
2. `rel="me"` leaking onto the obscura link, or lost on others → same test checks both. (Task 2)
3. A recovered site with an obscura.md link losing it → recover test. (Task 1)
4. `www.obscura.md` or a path (`https://obscura.md/imprint/`) → host pattern `(^|\.)obscura\.md$`; recover test uses a path. (Task 1)
5. Config with `platform: obscura` dropped as unknown → config test. (Task 1)

---

### Task 1: Platform in core and recover

**Files:**
- Modify: `src/types.ts` (`SocialPlatform`), `src/config.ts` (`VALID_SOCIAL_PLATFORMS`), `src/recover/parse-site.ts` (`SOCIAL_HOST_PATTERNS`)
- Test: `test/social-links.test.ts`, `test/recover/parse-site.test.ts`

- [ ] **Step 1: Tests** — in `social-links.test.ts`, `accepts all supported platforms` gets `{ platform: 'obscura', url: 'https://example.com/9' }` and expects length 9. In `parse-site.test.ts`, `it('recognises a link to obscura.md')`: `parseHomepage` on a minimal page whose footer has `<ul class="social-links"><li><a class="social-links__link" href="https://obscura.md/">…</a></li></ul>` (same markup as the themes) → `social_links` equals `[{ platform: 'obscura', url: 'https://obscura.md/' }]`.
- [ ] **Step 2:** `npx vitest run test/social-links.test.ts test/recover/parse-site.test.ts` — Expected: 2 FAIL.
- [ ] **Step 3:** Add `'obscura'` to the type, the list and `{ host: /(^|\.)obscura\.md$/u, platform: 'obscura' }`.
- [ ] **Step 4:** Same command — Expected: PASS; `npm run typecheck` clean.

### Task 2: Icon and rel in the themes

**Files:**
- Modify: `themes/{editorial,kiezkicker,newspaper}/templates/partials/social-icons.html`
- Test: `test/social-icons.test.ts` (new)

- [ ] **Step 1: Test** — for each theme, render `partials/social-icons.html` with Nunjucks (`new nunjucks.Environment(new nunjucks.FileSystemLoader(<theme>/templates))`) and `site.social_links = [{ platform: 'github', url: 'https://github.com/x' }, { platform: 'obscura', url: 'https://obscura.md' }]`; load into cheerio:
  - `it('<theme> draws the Obscura mark')`: the `a[href="https://obscura.md"]` contains `svg.social-links__icon` with a `circle[cx="12"][cy="5"]`.
  - `it('<theme> leaves rel="me" off the obscura link only')`: obscura link `rel` is `noopener`; github link `rel` is `me noopener`.
- [ ] **Step 2:** `npx vitest run test/social-icons.test.ts` — Expected: FAIL (no svg, rel `me noopener`).
- [ ] **Step 3:** In each partial: `rel="{% if link.platform == 'obscura' %}noopener{% else %}me noopener{% endif %}"`, and an `{% elif link.platform == "obscura" %}` branch with the icon from Global Constraints.
- [ ] **Step 4:** Same command — Expected: PASS (6 tests).

### Task 3: Docs and example site

**Files:**
- Modify: `docs/content-model.md` (social links section), `examples/default-site/site/config/site.yaml`

- [ ] **Step 1:** Docs: add `obscura` to the YAML example and the "Supported platforms" line, plus the missing `glass`; one sentence: `obscura` links to Obscura itself (a "made with Obscura" credit) and is not marked `rel="me"`.
- [ ] **Step 2:** Example `site.yaml`: `- platform: obscura` / `url: https://obscura.md` after the GitHub entry; add `obscura` to the "Supported platforms" comment and mention both links point to Obscura.
- [ ] **Step 3:** `npx vitest run test/example-site.test.ts`; init + build in a scratch copy, footer shows both icons in all three themes (screenshot); `npm run typecheck && npm run lint && npm run format:check && npm test` — Expected: all green.
- [ ] **Step 4:** Tick the ticket, Summary of Changes. Commit when told: `feat(themes): social link platform obscura with the Obscura mark [obscura-q32t]`.
