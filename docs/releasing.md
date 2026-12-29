# Releasing Obscura

How a new version of Obscura is cut. Releases are made by the maintainer; this page is the checklist, so every release goes the same way and nothing is left to memory.

A release is a pull request like any other, followed by a git tag and a GitHub release once CI on `main` is green. It changes no code: features and fixes reach `main` in their own pull requests first.

## Overview

1. Check what's on `main` since the last release (locally)
2. Update dependencies and fix `npm audit` findings (own pull request)
3. Version and changelog (release pull request)
4. Upgrade check (scratch copy of a site)
5. Merge, wait for green CI on `main` (GitHub)
6. Tag and GitHub release (GitHub)

Each release has a ticket (`chore: release X.Y.Z [obscura-xxxx]`), like any other change.

## 1. What's on `main`

List every change since the last tag:

```bash
git log --no-merges --oneline vX.Y.Z..main
```

The changelog is written from this list, at release time; pull requests don't add changelog entries. Read the commits, not only their titles: a squash-merged pull request often carries several changes.

**Choosing the version.** Obscura is in 0.x. A release with new features worth an upgrade note is a minor version (0.5.0); fixes and small features are a patch (0.4.1). When unsure, the maintainer decides.

## 2. Dependencies and `npm audit`

Before the release, in a pull request of its own:

- `npm outdated`, then `npm update` for minor and patch updates. Major updates get their own ticket.
- `npm audit`. Fix with `npm audit fix`, never `--force`.
- If a finding can't be fixed because an upstream package hasn't released a fix yet, try `overrides` in `package.json` with the fixed version on a scratch clone and run the test suite before writing "waiting for upstream". If it still can't be fixed, the changelog says so under **Known issue**.
- Run the full checks: `npm run typecheck`, `npm run lint` (newer lint rules bring new findings), `npm run format:check`, `npm test`, and a build of a real site.

## 3. Version and changelog

On a branch `release/X.Y.Z` off an up-to-date `main`:

```bash
npm version X.Y.Z --no-git-tag-version
```

Then add the new section at the top of [`CHANGELOG.md`](../CHANGELOG.md):

```markdown
## X.Y.Z — YYYY-MM-DD

One or two sentences: what this release is about.

### Upgrading from <previous version>

### <topic>
…
### Fixes
### For theme authors
### Dependencies
### Known issue
```

- **Open with a short summary**, then **Upgrading from …**: what a user has to do or check, and whether a clean build is needed. Answer that from the upgrade check (step 4), not from guesswork.
- **Group by topic**, not by commit: a section per feature, then *Fixes*, *For theme authors* (template and CSS changes custom themes must follow), *Dependencies*, *Known issue*. Leave out what's empty.
- **Claim nothing you haven't checked.** Every statement must hold against the code: "all", "every", "both", "only", what the sidecar editor can do, what other projects offer. Most corrections after past releases were sentences that promised a little too much.
- Link to the docs for details instead of repeating them.

The pull request title is `chore: release X.Y.Z [obscura-xxxx]`.

If `main` moves on while the release branch is open (for example the dependency pull request is merged), rebuild the branch on the new `main`: copy `CHANGELOG.md` aside, start the branch again, run `npm version` again and copy the changelog back.

## 4. Upgrade check

Prove what an upgrade does to an existing site, the way users upgrade: pull, `npm install`, build. Work on a copy, never on the site itself; on macOS, `cp -c -R` makes a copy-on-write clone in seconds, even of a large site.

1. Copy the site to a scratch folder, check out the **previous tag**, `npm ci`, `npm run build`. This is the baseline.
2. Record checksums of `dist/` and `site/`.
3. Check out `main`, `npm ci`, `npm run build`.
4. Compare:
   - **Images in `dist/assets/images`:** which were rewritten? Unchanged images mean no clean build is needed.
   - **`site/`:** a build must not change the user's content (sidecar files included).
   - **Pages:** mask every build timestamp first, then compare. The stamps look like `YYYYMMDD-HH:MM:SS`, in the generator meta tag (up to 0.6.1 also in the footer):

     ```bash
     sed -E 's/[0-9]{8}-[0-9]{2}:[0-9]{2}:[0-9]{2}/STAMP/g'
     ```

     Whatever differs after masking (and ignoring whitespace) is a real change and should match the changelog. Two differences are expected: the version, in the generator tag (`data-version`) and in the footer (on `main`, before the release pull request is merged, it is the old version with a patch level, like `0.6.1+3 (13a0d60)`), and, if the two builds ran on different days, the issue date and month on the newspaper theme's homepage.

The [example site](../examples/default-site/) works for this too; a real site with many photos and a custom theme finds more.

## 5. Merge and CI

Merge the release pull request (squash, as always). Then wait for CI on the merge commit on `main`:

```bash
gh run list --branch main --limit 3
```

(`gh run list --commit` needs the full SHA.) Look at the run of the commit before it too: a flaky test can show up only after a merge, and the tag should point to a commit with all checks green.

## 6. Tag and GitHub release

Tag the merge commit with an annotated tag and push it:

```bash
git tag -a vX.Y.Z <merge sha> -m "Obscura X.Y.Z"
git push origin vX.Y.Z
```

The release notes are the version's changelog section, without its `## X.Y.Z` heading. Links in `CHANGELOG.md` are relative (`docs/…`) and break on GitHub's release page: pin them to the tag first, as `https://github.com/jemayer/obscura/blob/vX.Y.Z/docs/…`. Anchors within the changelog (`#for-theme-authors`) become `https://github.com/jemayer/obscura/blob/vX.Y.Z/CHANGELOG.md#for-theme-authors`.

```bash
gh release create vX.Y.Z --verify-tag --latest --title "Obscura X.Y.Z" --notes-file notes.md
gh api repos/jemayer/obscura/releases/latest -q .tag_name
```

The last command checks the release is marked as latest (`gh release view --json` doesn't report it).

## Corrections after a release

If a sentence in the changelog turns out wrong, fix it in both places:

1. `CHANGELOG.md`, in a small pull request (`docs(changelog): …`, with the release ticket).
2. The published release: `gh release view vX.Y.Z --json body -q .body > notes.md`, change only the wrong sentence, `gh release edit vX.Y.Z --notes-file notes.md`. Keep the pinned links.

The tag stays where it is: it marks the code, not the notes.
