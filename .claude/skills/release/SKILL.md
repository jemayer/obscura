---
name: release
description: Prepare and publish an Obscura release, following docs/releasing.md.
argument-hint: "[version]"
disable-model-invocation: true
---

# Release Obscura $ARGUMENTS

[`docs/releasing.md`](../../../docs/releasing.md) is the checklist. Read all of it now, and follow it rather than your memory of earlier releases.

1. **Find out where the release stands**; it may already be under way:

   ```bash
   git fetch --tags; git tag --sort=-v:refname | head -3; node -p 'require("./package.json").version'
   git status -sb; git log --no-merges --oneline "$(git describe --tags --abbrev=0 origin/main)"..origin/main
   gh pr list; beans list -S release -s todo -s in-progress
   ```

2. **Say which step is next**, and go on from there. If no version was given, suggest one with the reason and let the user decide.

3. **Stop and wait for a yes at each of these points.** A yes covers that one action, not the next, and not the same action in a later release:

   | Before | Show |
   |---|---|
   | Committing the changelog | the complete new section, and how each claim was checked against the code |
   | Pushing, or opening a pull request | branch, title and description |
   | Pushing the tag | tag, commit, and the CI result of that commit |
   | Creating the GitHub release | the complete notes, with links pinned to the tag |
   | Editing a published release | the old and the new sentence |

4. **When it's published,** check that it is marked as latest, that the links in the notes work, and that the ticket is completed.

If a step in the checklist turns out wrong or missing, say so and propose the change to `docs/releasing.md`.
