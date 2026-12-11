# ADR-012: ESLint and Prettier for Linting and Formatting

- **Date:** 2026-02-27
- **Status:** Accepted

## Context

Obscura enforces strict TypeScript (no `any`, ever). But TypeScript's compiler only catches type errors — it doesn't enforce code style, catch common anti-patterns, or ensure consistent formatting across files and contributors.

Without automated linting and formatting, code style becomes a manual concern that erodes over time, especially when AI assistants are generating code.

## Decision

Use ESLint with `@typescript-eslint` for linting and Prettier for formatting. Configure them as part of the project scaffolding, before any application code is written.

Key rules:
- `@typescript-eslint/no-explicit-any` set to error (enforces the "no `any`" policy at the lint level, not just tsconfig)
- Prettier handles all formatting — no ESLint formatting rules
- `npm run lint` runs ESLint, `npm run format` runs Prettier

## Consequences

- Code style is enforced automatically, not by convention
- The "no `any`" policy is enforced by both tsconfig and ESLint (belt and braces)
- Contributors (human or AI) get immediate feedback on style violations
- Adds two dev dependencies and two config files — minimal overhead
- All code is formatted consistently from the first line

## Addendum (2026-12-11): Tests are checked too

Originally `lint`, `format`, and `typecheck` only covered `src/`. Tests drifted as a result: test data was missing fields that had since been added to `PhotoMetadata` and `ImageConfig`, which went unnoticed because Vitest strips types without checking them.

All checks now cover `test/` as well:

- `test/tsconfig.json` extends the root config with `noEmit`, so tests are type-checked without being compiled into `dist-build/`. ESLint's project service and editors pick it up automatically as the nearest `tsconfig.json`.
- `npm run typecheck` runs `tsc --noEmit && tsc -p test`; `npm run lint` and `npm run format` cover `src/` and `test/`.

One rule is relaxed for `test/**` only: `@typescript-eslint/no-non-null-assertion`. In `src/`, a wrong `value!` hides a missing check and crashes the build at runtime. In a test, a wrong `value!` crashes the test, which fails it — the outcome we want anyway. Rewriting every `!` in tests would add noise without adding safety. The rule stays an error in `src/`.
