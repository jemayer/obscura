---
# obscura-tptr
title: 'Built-in themes are self-contained: own tests and README in themes/<name>/'
status: completed
type: task
priority: high
created_at: 2026-12-20T00:24:55Z
updated_at: 2026-12-20T12:53:29Z
---

## Problem

A built-in theme should be one self-contained folder: copy it, delete it or review it as a unit. Since 0.3.1 that is no longer true for Kiezkicker:

- `themes/kiezkicker/` holds the manifest, templates and assets.
- Its tests live elsewhere: `test/kiezkicker.test.ts` (69 tests, 1663 lines), `test/kiezkicker-masonry.test.ts` and `test/kiezkicker-lightbox.test.ts`, plus Kiezkicker-only helpers (`buildKk`, `page`, `kkCss`, `phoneCss`, `outsidePhone`) defined inside the test file.
- Removing or renaming the theme means hunting through `test/`; a theme contributor has to know two places.

What is already right and should stay: the **shared** checks (`test/theme-contract.test.ts`, `test/recover/roundtrip.test.ts`) belong to the core. They discover themes through `themes/*/manifest.yaml` and need no per-theme code.

## Constraints found

- `copyThemeAssets` (`src/theme.ts`) copies only `assets/` into `dist/`, and the loader only reads `manifest.yaml`, `templates/` and `assets/`. A `tests/` folder inside a theme is never shipped or rendered.
- Test discovery, types, lint and format are scoped to `test/`: `vitest.config.ts` (`include: ['test/**/*.test.ts']`), `test/tsconfig.json` (`tsc -p test`), `npm run lint` (`eslint src/ test/`), `format`/`format:check` (`'src/**/*.ts' 'test/**/*.ts'`).
- Users override a built-in theme by copying it to `site/themes/<name>/` (docs/theming.md). Copied tests would carry relative imports into the repo's `test/` helpers and must not be picked up from `site/`.
- The CI job names (and so the "Protect Main" ruleset) don't depend on test paths.

## Options

1. **Co-locate theme tests: `themes/<name>/tests/*.test.ts`** (recommended). Widen the four tool configs to `themes/*/tests/**/*.ts`. Theme tests import a small, stable kit from `test/helpers/` (fixture build, page loading, reading the built CSS, slicing media-query blocks). One folder is the whole theme; deleting it removes its tests; the shared contract still runs from `test/`.
   - Cost: theme tests reach out of the folder for the kit (`../../../test/helpers/theme-kit.js`), so the folder is self-contained, not standalone. Fine for built-in themes, which live in this repo.
2. **Group them under `test/themes/<name>/`.** Tidier `test/`, zero config changes, but the theme is still split across two places. Doesn't fix the problem.
3. **A Vitest project per theme, or a theme as an npm workspace package** with its own config and dependencies. Truly standalone, but heavy: extra configs, lockfile and CI complexity for two themes. Revisit only if third-party theme packages become a goal.

## Plan (option 1)

1. **ADR-020: built-in themes carry their own tests.** Decision, the folder layout, what is shared and what is theme-specific, and that `site/themes/` is never scanned for tests.
2. **Theme test kit** `test/helpers/theme-kit.ts`: move the generic parts of the Kiezkicker helpers there, named for any theme: `buildTheme(theme, options)`, `page(build, path)`, `themeCss(build)` (built `style.css`, comments stripped), `mediaBlocks(css, query)` (all blocks for one media query) and `outsideMedia(css, query)`. Kiezkicker-only wrappers stay in the theme's tests.
3. **Move the tests:** `git mv` the three files to `themes/kiezkicker/tests/` (`kiezkicker.test.ts`, `masonry.test.ts`, `lightbox.test.ts`) so history follows; fix imports to the kit and `src/`.
4. **Widen the configs:**
   - `vitest.config.ts`: `include: ['test/**/*.test.ts', 'themes/*/tests/**/*.test.ts']`.
   - `test/tsconfig.json`: add `../themes/*/tests/**/*`.
   - `eslint` script: `eslint src/ test/ themes/*/tests/`. Check that `eslint.config.js` applies the strict TypeScript rules there too.
   - `format` and `format:check`: add `'themes/*/tests/**/*.ts'`. Prettier must still not touch templates: list `.ts` only.
5. **Guard rails**, as tests in `test/theme-contract.test.ts`:
   - The build never copies `tests/` into `dist/` (assert no `dist/assets/theme/tests`).
   - Every `*.test.ts` under `themes/` is inside a `tests/` folder.
   - Optional: a theme without `tests/` is allowed (custom themes); the contract still applies.
6. **Each built-in theme gets a README** (decided 2026-12-20): `themes/editorial/README.md` and `themes/kiezkicker/README.md` describe the theme (look, features, phone behaviour, custom properties to tweak, its tests). docs/theming.md keeps a short section per theme with a link, so the detailed description lives in the theme folder. The README is never copied to `dist/` (only `assets/` is).
7. **Editorial gets `themes/editorial/tests/`** (decided 2026-12-20) for checks that belong ONLY to Editorial: assertions on Editorial's own markup or CSS that would not hold for Kiezkicker. Checks of core behaviour that merely render through the default theme stay in `test/`. Method:
   - Today 14 test files build with Editorial, explicitly or as the default theme (navigation, subtitle, dates, build, slugs-build, image-validation, image-prune, theme, recover/*). Most test core behaviour (image cache, slugs, recovery).
   - Run those files once with the fixtures' theme switched to `kiezkicker`. Every assertion that then fails is a candidate.
   - Sort each candidate: (a) Editorial-only (its markup or CSS) → move to `themes/editorial/tests/`; (b) core behaviour checked through Editorial's markup → keep in `test/`, and if possible make it theme-neutral (check the data, not the markup) so it holds for every theme.
   - Same test count before and after; every moved test listed in the PR.
8. **Docs:**
   - `docs/theming.md`: a theme folder may contain `tests/`. When copying a built-in theme to `site/themes/` to override it, leave `tests/` out.
   - `CONTRIBUTING.md` and `CLAUDE.md` (directory layout): where theme tests live.
   - Update the "How built-in themes are tested" paragraph.
9. **Verify:**
   - The test count is unchanged: `npx vitest list --json` has the same 544 tests before and after, by name.
   - Typecheck, lint and format cover the moved files: break one on purpose and watch each tool catch it.
   - CI is green.

## Acceptance criteria

- `themes/kiezkicker/` contains everything Kiezkicker-specific: templates, assets and tests. `test/` has no Kiezkicker-only test or helper.
- `npm test`, `typecheck`, `lint` and `format:check` cover `themes/*/tests/` with the same strictness as `test/`.
- Nothing from `tests/` reaches `dist/`, and nothing under `site/` is picked up as a test.
- The same 544 tests run before and after the move (more only if new guard rails are added).
- `themes/editorial/` and `themes/kiezkicker/` each have a `README.md` and a `tests/` folder; docs/theming.md links to the READMEs.
- Editorial-only checks live in `themes/editorial/tests/`; `test/` keeps only core and shared tests.

## Decisions (2026-12-20)

- **Theme READMEs: yes**, for Kiezkicker and Editorial (step 6).
- **Editorial-only checks move to `themes/editorial/tests/`**, but only those that belong ONLY to Editorial and would not hold for Kiezkicker (step 7). Core behaviour stays in `test/`.
- Custom themes in `site/themes/` stay as they are: `tests/` and `README.md` are optional, never required, and nothing under `site/` is scanned for tests. Verified: a copy of Kiezkicker without tests in `site/themes/mytheme/` builds normally.

## Summary of Changes

- **ADR-020** (`docs/adr/ADR-020-self-contained-themes.md`): a built-in theme is one folder with `manifest.yaml`, `templates/`, `assets/`, `tests/` and `README.md`; shared checks stay in `test/`.
- **Shared helpers:** instead of a separate `theme-kit.ts`, the existing `test/helpers/themes.ts` (already home to `buildFixtureWithTheme` and `builtinThemes`) gained `page`, `themeCss`, `mediaBlocks` and `outsideMedia`. Kiezkicker keeps thin wrappers (`kkCss`, `phoneCss`, `outsidePhone`).
- **Moved with `git mv`:** `test/kiezkicker.test.ts` → `themes/kiezkicker/tests/kiezkicker.test.ts`, `test/kiezkicker-masonry.test.ts` → `themes/kiezkicker/tests/masonry.test.ts`, `test/kiezkicker-lightbox.test.ts` → `themes/kiezkicker/tests/lightbox.test.ts`.
- **Configs:** vitest include, `test/tsconfig.json`, `npm run lint`, `format`/`format:check` and the ESLint test rules cover `themes/*/tests/`. ESLint type-checks theme tests with `test/tsconfig.json` (the nearest tsconfig would be the root's, which covers `src/` only). Breaking a theme test on purpose fails typecheck, lint and format:check.
- **Editorial-only checks** (found by running every test with Kiezkicker's templates and CSS in place of Editorial's: 5 of 544 failed) → `themes/editorial/tests/editorial.test.ts`: the 5 "subtitle template rendering" tests from `test/subtitle.test.ts` (config parsing stays) and "editorial is untouched by the kiezkicker blog contents page" from the Kiezkicker tests. `test/build.test.ts` "generates blog index" stays in core; its date check no longer depends on Editorial's CSS class.
- **Guard rails** in `test/theme-contract.test.ts`, per theme: has a README, keeps its own tests in `tests/`, ships neither its tests nor its README (notes inside `assets/`, such as `fonts/README.md`, still ship). Each was seen failing.
- **READMEs** for both themes. Kiezkicker's detailed description moved there from `docs/theming.md`. Editorial's README has the current custom properties; the guide's old list (Playfair Display, `#faf9f7`, …) was out of date and is gone.
- **Docs:** theming guide (short theme sections with links, folder tree, copy command without `tests/`, testing paragraph), CONTRIBUTING, CLAUDE.md.
- **Verified:** the same 544 tests by name before and after, plus 6 new guard rails = 550, all passing.
