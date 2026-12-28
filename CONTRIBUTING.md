# Contributing to Obscura

Thanks for wanting to make Obscura better! Bug reports, fixes, and improvements are all welcome. This guide covers what you need to know to get a pull request merged without a lot of back-and-forth.

## Before You Start

- **Small fixes** (typos, obvious bugs, small improvements) — just open a pull request.
- **Bigger changes** (new features, new dependencies, changes to how the build pipeline or content model works) — please [open an issue](https://github.com/jemayer/obscura/issues) first so we can agree on the approach before you invest the time.
- **One topic per pull request.** Unrelated changes (e.g. a bug fix plus a reformat of other files) are much harder to review — split them up.

**Built something with Obscura? Show us!** A link in an [issue](https://github.com/jemayer/obscura/issues/new?title=My%20site%3A%20) is welcome too, no code needed.

## Setup

You'll need [Node.js](https://nodejs.org/) 22 or later.

```bash
git clone https://github.com/<your-username>/obscura.git
cd obscura
npm install
npm run init    # scaffold an example site in site/
npm run dev     # build and preview at localhost:3000
```

`site/` is user content and is not tracked in the repository — don't commit it. See [Getting Started](docs/getting-started.md) for the full walkthrough.

## Before Opening a Pull Request

Run all four checks and make sure they pass:

```bash
npm run typecheck
npm run lint
npm run format:check   # or `npm run format` to fix
npm test
```

All four checks cover `src/`, `test/` and the built-in themes' own tests in `themes/*/tests/`. Tests are type-checked through `test/tsconfig.json` (no output is emitted) and linted with the same strict rules as `src/`, with one exception: non-null assertions (`value!`) are allowed in tests (see [ADR-012](docs/adr/ADR-012-eslint-prettier.md)).

GitHub Actions runs the same four checks on every pull request, on Node 22, 24, and 26 (see `.github/workflows/ci.yml`). The tests also run in `America/Los_Angeles` and `Pacific/Auckland`, because dates must not depend on the build machine's timezone ([ADR-017](docs/adr/ADR-017-content-dates.md)). To reproduce that locally: `TZ=America/Los_Angeles npm test`. One of the runs also builds the example site with every built-in theme; locally: `bash .claude/skills/verify/scripts/build-example.sh` (it works in a scratch folder and doesn't touch your `site/`). When handling photo or post dates, always go through `src/dates.ts`. A pull request can only be merged once they pass. If your first pull request's checks show as waiting, that's expected: a maintainer has to approve CI runs for first-time contributors.

## Code Conventions

- **TypeScript strict mode, no `any`.** Both the compiler and ESLint enforce this. Use `unknown` and narrow it.
- **ES modules.** Use `.js` extensions in relative imports (`import { foo } from './bar.js'`).
- **Readonly data.** Interfaces use `readonly` properties; data flows forward through the pipeline and is never mutated in place.
- **Formatting is Prettier's job** — single quotes, trailing commas, 80 columns (see `.prettierrc`). Don't hand-format, and don't reformat code you didn't otherwise change.
- **Match the surrounding code** in naming, comment density, and structure.
- **Core types live in `src/types.ts`.** They're the contract between pipeline stages — change them deliberately. The steps of a build are listed in [`docs/cli.md`](docs/cli.md#npm-run-build).

### Error Policy

Obscura distinguishes between problems that must stop the build and problems a photographer can fix later:

- **Hard error (build fails):** the site would be wrong or lose something, like a missing photo shortcode, or a sidecar that can't be read (its photo would lose its `listed: false` and its license).
- **Warn and continue:** there is a sensible fallback, like missing EXIF data (the user can fill in the sidecar) or a misspelled setting (the default applies).

Every case is in the table in the PRD, ["Error Handling"](docs/product/PRD.md#error-handling); add a line when you add one. New code should fit into one of these categories. Never fail silently: if data is dropped or broken, the user should see a warning.

### Build Output

Messages in the build output come in four kinds. Choose by what the user should do:

- **Warning:** something is probably wrong, and the build carries on. The details say what to do.
- **Notice:** nothing is wrong, but there's advice worth acting on. Shown at the end of the build.
- **Status:** a report of what happened, with nothing to do.
- **Error:** the build stops (see the error policy above). Throw an `Error` with the reason, or an `ErrorWithDetails` if it needs more lines; the reporter turns it into the message.

In code, a message is a `Message` (`src/messages.ts`): its kind, the first line as `text`, the rest as `details`. **Write only the words.** Symbols, indents, empty lines, colours and "Build failed:" are added for you, the same way in every command. Print errors and warnings through `terminalOutput` (`src/terminal/output.ts`), not `console`: in a terminal it makes errors bold and red, warnings bold and yellow. The last line of a success goes through `printSuccess()`, which makes it green. **Paths are shown from the project folder** (`site/content/posts/a.md`), never absolute: errors are shortened when they're shown, so an `Error` can carry any path, but show one from a `catch` with `errorText()`, not `error.message`; in any other message, write the short path yourself. So this:

```ts
{
  kind: 'warning',
  text: 'Folder site/content/photos/berlin/ has 12 photos but no gallery configuration.',
  details: [
    'Add an entry to site/config/galleries.yaml (slug: berlin) for the gallery to build.',
  ],
}
```

is shown as:

```
⚠ Folder site/content/photos/berlin/ has 12 photos but no gallery configuration.
  Add an entry to site/config/galleries.yaml (slug: berlin) for the gallery to build.
```

Warnings found while building go out as `message` events as soon as they're found; those that need the whole build first (slug collisions, outdated slugs) go into the result and are shown at the end.

## Tests

A change isn't done until it's tested. Tests use [Vitest](https://vitest.dev/) and live in `test/`. A built-in theme keeps the tests that hold for it alone in its own folder, `themes/<name>/tests/`, so the theme stays one folder; the checks every theme must pass stay in `test/theme-contract.test.ts` (see [ADR-020](docs/adr/ADR-020-self-contained-themes.md)).

- **Bug fixes** should include a test that fails without the fix.
- **New behaviour** needs tests covering it, including edge cases and the error paths.
- **Prefer generated fixtures.** Where possible, create test images on the fly with `sharp` (see `test/exif.test.ts`) instead of committing binary files.
- **Committed fixtures** go in `test/fixtures/`. Keep them tiny, and add a `README.md` next to them documenting where each one comes from and its license. Only use material you're allowed to redistribute, e.g. your own work or CC0.

## Documentation

Docs are part of the change, not a follow-up. If your pull request changes behaviour, configuration, or commands, add, correct or remove what's affected in the same PR. Search for the old behaviour: the same fact can be in several files.

- `docs/` — user documentation (getting started, updating, content model, configuration, sidecar editor, theming, deployment, CLI); a new file gets a line in [`docs/README.md`](docs/README.md) and in the README
- `docs/product/PRD.md` — if the change affects what Obscura does or leaves out, its routes, or what stops the build and what only warns
- `themes/<name>/README.md` — if a built-in theme looks or behaves differently
- `examples/default-site/site/config/` — the comments in `site.yaml` and `galleries.yaml` explain every setting
- **A new setting** in `site.yaml` or `galleries.yaml` that `npm run recover` can't restore: add it to the lists in `src/recover/report.ts` and in [`docs/cli.md`](docs/cli.md#npm-run-recover----url-target-dir), "Check these settings yourself"; both must match
- `CLAUDE.md` and `.claude/` (skills, hooks) — if a command, convention or workflow for agents changes
- Comments in code, tests and theme templates — if they describe the old behaviour
- `CHANGELOG.md` — no need: the changelog is written at release time, from the commits on `main` (see [Releases](#releases))
- `README.md` — if a feature list or quick start is affected

### Architecture Decision Records

Significant technical choices — a new dependency, a new pipeline stage, a change in how data is interpreted — are recorded as ADRs in [`docs/adr/`](docs/adr/README.md). If your change makes such a choice, add a **new** ADR (next free number, same structure as the existing ones) rather than rewriting an old one, and a line for it in the [index](docs/adr/README.md). If it supersedes an earlier decision, say so in both. A decision that only gets extended can take a dated addendum at its end instead. When in doubt, ask in the issue.

## Using AI Coding Agents

Obscura is built with AI coding agents, and you're welcome to use them too. The bar is the same for every pull request:

- **You own the change.** Be able to explain it, or show it works, ideally with tests in the pull request. "The agent wrote it" isn't an answer in review.
- **Keep it small.** Agents make big diffs cheap, but reviewing them is still expensive. [One topic per pull request](#before-you-start).
- **Make the tests meaningful.** A test should fail when the behaviour breaks, not just restate the code.
- **Say so.** Mention substantial agent use in the pull request, or keep the `Co-Authored-By:` trailer. It's not held against you.
- **Write issues and comments yourself.** Report only what you've confirmed.
- **Respect licenses.** Don't contribute code an agent reproduced from an incompatibly licensed source.

[`CLAUDE.md`](CLAUDE.md) gives agents the checks to run and the conventions they can't read from the code. It's plain Markdown, so any tool can use it, and fixes to it are welcome. `AGENTS.md`, which many other tools look for, only points there.

In Claude Code, a hook in `.claude/settings.json` refuses a commit whose message has no `Docs:` line saying which [docs](#documentation) were checked and changed. It doesn't affect commits you make yourself.

## Tickets (Optional)

The open backlog lives in [`.beans/`](.beans/): one Markdown file per ticket, managed with [beans](https://github.com/hmans/beans). You can just read the files; nothing needs installing. Bug reports and proposals still go to [GitHub Issues](https://github.com/jemayer/obscura/issues).

If you'd like to use the CLI, install [beans](https://github.com/hmans/beans), then:

```bash
beans list --ready      # tickets ready to start
beans show <id>         # one ticket in full
```

If your pull request implements a ticket, append its ID to the commit message (`feat(theme): gallery cover images [obscura-51m3]`) and update the ticket in the same commit. Both are optional. Ticket IDs in older commits may refer to tickets that were never published.

To have Claude Code work with the tickets, add the beans hook to your personal, gitignored `.claude/settings.local.json`:

```json
{
  "hooks": {
    "SessionStart": [{ "hooks": [{ "type": "command", "command": "beans prime" }] }]
  }
}
```

`beans prime` tells the agent to track all its work as tickets, so only add it if that's what you want.

## Branches and Pull Requests

`main` only changes through pull requests, and only once CI is green. Maintainers work the same way.

- **Branch off an up-to-date `main`** and keep the branch short-lived: one topic, merged within days, deleted after the merge.
- **Name it `<type>/<topic>`**, using the commit types below: `fix/webp-exif`, `docs/cli-flags`, `feat/gallery-covers`.
- **Pull requests are squash-merged**, so the pull request title becomes the commit on `main`. Write it as a [Conventional Commit](#commits). The commits on your branch can be as granular as you like.
- **If `main` moves on**, rebase your branch onto it or merge `main` in, whichever you prefer.

## Commits

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>
```

For example: `fix(exif): read metadata from WebP containers` or `docs(cli): document the --clean flag`.

Common types are `feat`, `fix`, `docs`, `test`, `refactor`, `style`, and `chore`. The scope is usually the module or area you touched (`exif`, `images`, `recover`, `theme`, …).

Maintainers also append a ticket ID (e.g. `[obscura-4z74]`); see [Tickets](#tickets-optional). You don't need to.

## Releases

Releases are cut by the maintainer: a release pull request with the version and changelog, then a git tag and a GitHub release once CI on `main` is green. The full checklist is in [`docs/releasing.md`](docs/releasing.md).

## License

Obscura is [MIT licensed](LICENSE). By contributing, you agree that your contributions are licensed under the same terms.
