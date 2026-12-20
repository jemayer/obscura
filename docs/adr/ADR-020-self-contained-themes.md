# ADR-020: Built-in Themes Carry Their Own Tests and README

- **Date:** 2026-12-20
- **Status:** Accepted

## Context

A built-in theme should be one folder that can be copied, reviewed or removed
as a unit. Since 0.3.1 that was no longer true: `themes/kiezkicker/` held the
manifest, templates and assets, while its tests lived in `test/`
(`kiezkicker.test.ts`, `kiezkicker-masonry.test.ts`,
`kiezkicker-lightbox.test.ts`), together with Kiezkicker-only helpers. Removing
or renaming the theme meant hunting through `test/`, and a theme contributor
had to know two places.

The **shared** checks are a different matter. `test/theme-contract.test.ts`
and `test/recover/roundtrip.test.ts` find every built-in theme through
`themes/*/manifest.yaml` and need no per-theme code. They belong to the core.

What the build reads from a theme is narrow: the loader reads `manifest.yaml`
and `templates/`, and `copyThemeAssets` copies only `assets/` into `dist/`.
Anything else in a theme folder is never rendered or shipped.

## Decision

**A built-in theme is one folder:**

```
themes/<name>/
  manifest.yaml
  templates/
  assets/
  tests/        # the theme's own tests (*.test.ts)
  README.md     # what the theme looks like and how to tweak it
```

1. **Theme-specific tests live in `themes/<name>/tests/`.** Vitest, `tsc -p
   test`, ESLint and Prettier cover `themes/*/tests/` with the same rules as
   `test/`.
2. **Shared checks stay in `test/`**: the theme contract and the recovery
   round trip run for every built-in theme. A new theme gets them without
   writing a test.
3. **Theme tests use the shared test helpers** in `test/helpers/themes.ts`
   (build the fixture site with a theme, load a page, read the built
   stylesheet, slice media-query blocks). So the folder is self-contained but
   not standalone: its tests run inside this repo. That is fine for built-in
   themes, which ship with the repo.
4. **Core behaviour stays in `test/`**, even where it is checked through the
   default theme's markup. Only checks that hold for one theme alone move into
   that theme's `tests/`.
5. **Each built-in theme has a `README.md`.** The theming guide keeps a short
   section per theme and links to it.
6. **Custom themes are unchanged.** In `site/themes/`, `tests/` and
   `README.md` are optional, and nothing under `site/` is scanned for tests.
   When copying a built-in theme to `site/themes/` to override it, leave
   `tests/` out: its imports point into the repo's `test/` folder.

Guard rails in `test/theme-contract.test.ts`: the build never copies a theme's
`tests/` or `README.md` into `dist/`, and every `*.test.ts` under `themes/`
sits in a `tests/` folder.

## Alternatives Considered

- **`test/themes/<name>/`.** Tidier `test/` and no config changes, but the
  theme is still split across two places. Doesn't solve the problem.
- **A Vitest project or npm workspace package per theme**, with its own
  config and dependencies. Truly standalone, but extra configs, lockfile and
  CI work for two themes. Worth revisiting only if themes are ever published
  as separate packages.

## Consequences

- Deleting `themes/<name>/` removes the theme and its tests together.
- The tool configs list two test roots: `test/` and `themes/*/tests/`.
- Not a breaking change: sites, their config, the build and its output are
  untouched.
