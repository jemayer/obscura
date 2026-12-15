---
# obscura-r0s3
title: 'npm run prune-refs: remove dangling .ref.yaml files on request'
status: todo
type: feature
priority: low
created_at: 2026-09-26T15:59:54Z
updated_at: 2026-09-26T15:59:54Z
parent: obscura-4kh4
blocked_by:
    - obscura-rzru
---

An explicit command to clean up `.ref.yaml` files whose target photo is genuinely
gone — the deliberate counterpart to the build, which reports dangling refs but
must never delete one.

## Why it is a command and not a build step

The build cannot safely prune. ADR-011 gitignores original images while `.ref.yaml`
files are committed, so in a fresh clone or CI checkout there are no images and
*every* ref dangles. A build that pruned would erase the user's whole curation and
show it as their own deletion in `git status`. The only content a build writes today
is additive (`generateSidecars`).

A user-invoked command can do what a build pass cannot: show what it is about to
remove, ask before acting, and refuse outright in the ambiguous case. This follows
the existing shape of `npm run sidecar` and `npm run migrate`.

## Behaviour

- [ ] List every dangling ref: the ref file, the missing slug, the gallery it would have joined
- [ ] Require confirmation before deleting anything; support a non-interactive `--yes` for scripted use
- [ ] **Refuse to prune refs whose target gallery loaded no photos at all** — that is the images-not-provided case, not a dangling ref. Report them separately as skipped, with the reason.
- [ ] Exit non-zero when nothing could be pruned because of the above, so a CI misconfiguration is not mistaken for a clean run
- [ ] Do nothing and say so plainly when there are no dangling refs

## Notes

- Deleting is not the only right fix and the output should say so: a dangling ref
  usually means the photo was **renamed or moved**, in which case the ref should be
  edited rather than removed. Consider offering the rename case explicitly if the
  target gallery contains a photo whose slug is a near match.
- Wire it up as an `npm` script alongside the existing ones and document it in
  `docs/cli.md` and `docs/content-model.md`.

## Todo

- [ ] Implement, reusing the dangling-ref detection from the build rather than duplicating it
- [ ] Tests: dangling ref pruned on confirmation; ref left alone when its gallery is empty; no-op when nothing dangles; `--yes` path
- [ ] `npm run typecheck && npm run lint && npm test`
- [ ] Document in `docs/cli.md` and the ref section of `docs/content-model.md`
- [ ] Commit
