---
name: verify
description: Use before every commit in Obscura (docs-only ones too), or when asked whether a change really works. Covers the four checks, a real site build where the change can affect it (the tests don't include one), and whether the docs still hold.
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

3. **Look at the change** in what was built: the page, feed or message it affects. If it places photos (templates, CSS, `<img>` tags from `src/`), check it with slow photos too: [docs/theming.md, "Slow connections"](../../../docs/theming.md#slow-connections). If the example site doesn't show it, add the case to the scratch folder's `site/` and run `node dist-build/cli.js` there again.

4. **Docs.** As important as the tests, and needed for every commit. What must be added, corrected or removed, for users and for agents?

   - Go through **every** place listed in [CONTRIBUTING.md, "Documentation"](../../../CONTRIBUTING.md#documentation), one by one.
   - Search the whole repo (except `site/` and `docs/superpowers/`) for the behaviour, setting or message that changed, by its old wording too. Search **all file types**: comments in templates, code and YAML go out of date as well. The same fact is often in more than one file.
   - Report a table with a result for each place: updated, nothing to change (and why), or not checked. Never leave out a place you skipped.
   - Sum it up in the commit message, as one line that starts with `Docs:`. A hook (`.claude/hooks/require-docs-line.js`) refuses the commit without it.

Report each check with its result, what was built or tried and what you saw, the docs table from step 4, and anything you couldn't check. If nothing was built, say why in one line. A failure that was there before the change is still reported.
