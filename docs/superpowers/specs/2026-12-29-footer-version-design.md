# Footer shows the Obscura version: design

Ticket: obscura-selr. Approved 2026-12-29.

**Why:** "Built with Obscura 20261229-00:32:10." is the build time but reads like a version. People who pull `main` between releases should see what built their site.

**Result:** `Built with Obscura 0.6.1.` on a release, `Built with Obscura 0.6.1+1 (0e38aa7).` after it.

## Approaches

- **Chosen: count only engine commits** since the tag `v<package.json version>`: those touching `src/`, `themes/`, `package.json` or `package-lock.json`. The hash is the newest of them. Commits to `site/` in a fork don't count, and merged Obscura commits keep their hashes. A fork's own engine changes count.
- `git describe`: counts users' photo commits, and shows their hash.
- Compare with `upstream/main`: depends on how remotes are set up.

## Decisions

- New template global `obscura_version_full`; `obscura_version` stays plain.
- Plain version, without a message, when: no git, no such tag, the tag isn't an ancestor of `HEAD`, a shallow clone, or Obscura isn't the root of the repository. The version is still correct and there is nothing to do.
- Uncommitted changes aren't shown.
- The generator tag stays as it is, with the build time. No `data-commit`, so no ADR-015 addendum.
- Custom themes keep their footer until they change it themselves (changelog note).
