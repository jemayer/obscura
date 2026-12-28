---
name: verify
description: Use before committing a code, theme or dependency change in Obscura, or when asked whether a change really works. Covers the four checks and, where the change can affect it, a real site build, which the tests don't include.
---

# Verify a change

1. **Checks.** Always run all four, even if one fails:

   ```bash
   npm run typecheck; npm run lint; npm run format:check; npm test
   ```

2. **Try it for real.** The changed files (`git status --short`) decide how much. If several rows match, do each of them:

   | What changed | Do |
   |---|---|
   | Only docs, tickets, tests or code comments | Nothing more |
   | A tool that isn't part of the build (sidecar editor, `recover`, `validate`, …) | Try that tool, if its behaviour changed |
   | One theme | Build the example site with that theme |
   | Anything the build uses (`src/build.ts` and what it imports, `examples/`), several themes, or dependencies | Build the example site with all themes |

   ```bash
   bash "${CLAUDE_SKILL_DIR}/scripts/build-example.sh"            # all themes
   bash "${CLAUDE_SKILL_DIR}/scripts/build-example.sh" newspaper  # one theme
   ```

   The script builds the working tree, uncommitted changes included, in a scratch folder and prints its path. Each theme's pages are in `dist-<theme>/`. `site/` in this checkout is never touched; try tools in the scratch folder too, for example `node dist-build/sidecar-cli.js`.

3. **Look at the change** in what was built: the page, feed or message it affects. If the example site doesn't show it, add the case to the scratch folder's `site/` and run `node dist-build/cli.js` there again.

Report each check with its result, what was built or tried and what you saw, and anything you couldn't check. If nothing was built, say why in one line. A failure that was there before the change is still reported.
