---
name: tidy-up
description: Use when the user says a pull request is merged and asks to tidy up ("merged, tidy up"), or asks to clean up a merged branch.
---

# Tidy up after a merge

Pull requests are squash-merged, so git never sees the branch as merged and `git branch -d` refuses. GitHub's state and the commit comparison below replace that safety check.

1. **Look first.**

   ```bash
   git branch --show-current; git status --short
   gh pr view <branch or number> --json number,state,headRefName,headRefOid,mergeCommit
   ```

   Go on only if the state is `MERGED`. If there are uncommitted changes to tracked files, stop and ask. Untracked files stay where they are.

2. **Is everything on the branch in the pull request?** `git log --oneline <headRefOid>..<branch>` must be empty. If it lists commits, they were never merged: show them and ask.

3. **Update `main`.**

   ```bash
   git switch main && git pull && git fetch --prune
   ```

   `main` must now contain the merge commit. If the pull fails at signing or authentication, the SSH agent is probably locked: ask the user to unlock it.

4. **Delete the branch:** `git branch -D <branch>`, only this one. If it still exists on GitHub, ask before deleting it there.

5. **Dependencies.** If the merge changed `package-lock.json`, run `npm install`.

6. **Ticket.** If the pull request had one (`[obscura-xxxx]`), check with `beans show` that it is completed. If not, say so; don't commit to `main`.

Report in two or three lines: the merge commit on `main`, what was deleted, and anything left over. Then name the next open step, if there is one.
