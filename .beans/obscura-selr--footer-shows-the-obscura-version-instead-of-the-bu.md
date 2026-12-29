---
# obscura-selr
title: Footer shows the Obscura version instead of the build time
status: completed
type: feature
priority: normal
created_at: 2026-12-29T00:18:18Z
updated_at: 2026-12-29T11:21:26Z
---

The footer of every built-in theme says "Built with Obscura 20261229-00:32:10." The number is the build time, but it reads like a version. It should show the version, and how far the checkout is past that release, because people who `git pull` are often on `main` between two releases:

- on a release: `Built with Obscura 0.6.1.`
- after it: `Built with Obscura 0.6.1` plus a patch level, e.g. `0.6.1+3 (13a0d60)` (format to be decided)

## Today

- `themes/{editorial,kiezkicker,newspaper}/templates/base.html` print `build_timestamp` in the footer and in `<meta name="generator">`.
- `src/rendering.ts` sets the globals `build_timestamp` and `obscura_version` (from `package.json`). So the version alone is a template-only change; the patch level needs git, which nothing in `src/` calls yet.

## HTML header: proposal

Keep `<meta name="generator">` as it is, at most add to it:

- `content="Obscura <timestamp>"`: `src/recover/identify.ts` needs the `Obscura ` prefix and takes everything after it as the build time for the recovery report. A version there wouldn't break recovery, but the report would show it as the build time. With the footer changed, this is also the only place left with the build time.
- `data-theme`: stable contract (ADR-015), don't touch.
- `data-version`: already has the version. Keep it the plain `package.json` version, so that recovery can compare it.
- Optional: the patch level in a new attribute, e.g. `data-commit`. Recovery ignores unknown attributes, and older sites simply don't have it. Needs a dated addendum in ADR-015.

## Patch level: what to watch out for

- **Forks that commit `site/`:** `HEAD` is then the user's own commit, not Obscura's. The hash would mean nothing to us, and the count would include their commits.
- **No tags or no history:** forks may lack the tags, and `actions/checkout` fetches only one commit by default (the workflow in `docs/deployment.md`). `git describe` fails there.
- **No git at all:** ZIP download, or a copy without `.git` (the `verify` build script makes one). If the folder lies inside another repository, git would report that one's commit.
- In all these cases: show the plain version, never fail the build. Decide whether that needs a message (CONTRIBUTING.md, "Error Policy").

## Tasks

- [x] Decide the format, and what counts as the patch level in a fork with its own commits
- [x] Decide whether the header gets `data-commit`
- [x] Provide the patch level as a template global, with the fallback to the plain version
- [x] Footer of all three built-in themes: version instead of build time
- [x] Tests: on a release, after a release, without git, without tags; the footer in `test/theme-contract.test.ts`; the recovery round trip still passes
- [x] Docs: globals in `docs/theming.md`; `docs/releasing.md` step 4 (the footer no longer has a timestamp to mask, but its version now differs between the two builds); ADR-015 addendum if the header changes
- [x] Changelog note for custom themes: they keep their old footer until they change it themselves

## Decisions

- Format `0.6.1+3 (13a0d60)`. Only commits touching `src/`, `themes/`, `package.json` or `package-lock.json` count, so a fork's `site/` commits don't.
- No `data-commit`: nothing would read it. The generator tag is unchanged.
- Without usable git history: the plain version, no message.

## Summary of Changes

- `src/obscura-version.ts` works out version and patch level; new template global `obscura_version_full`, printed in the footers of all three themes.
- Docs: `docs/theming.md`, `docs/releasing.md` step 4.

## For the next changelog ("For theme authors")

Custom themes keep the build time in their footer until they change it themselves: in `base.html`, replace `{{ build_timestamp }}` in the footer with `{{ obscura_version_full }}`. Leave the one in the generator tag.
