---
# obscura-kgxu
title: GitHub Actions deploy workflow
status: draft
type: feature
priority: normal
created_at: 2026-03-05T13:15:31Z
updated_at: 2026-03-05T13:15:31Z
parent: obscura-5mpy
---

## Problem

The PRD lists CI/CD as a future epic. Photographers using Obscura need to deploy their site somewhere, and GitHub Pages is the most natural fit — the repo is already on GitHub, Pages is free, and it handles HTTPS. But setting up a GitHub Actions workflow that correctly builds Obscura (without pushing original photos) requires knowledge most photographers don't have.

## Requirements

- Provide a ready-made GitHub Actions workflow file (e.g. `.github/workflows/deploy.yml`)
- The workflow should:
  - Trigger on push to main (or a configurable branch)
  - Install dependencies and run `npm run build`
  - Deploy the `dist/` directory to GitHub Pages
  - Handle the fact that original photos are gitignored — they must be present for the build. Options include: Git LFS, a separate asset upload step, or building only from cached/already-processed images
- Document the setup process clearly in the deployment guide
- Consider offering this as an option during `npm run init` ("Would you like to set up GitHub Pages deployment?")

## Open Questions

- The original photos problem is the hard part. If photos aren't in the repo, the CI build can't process them. Possible approaches:
  - Git LFS for originals (simple but costs money at scale)
  - Upload processed images to a release/artifact and restore them in CI
  - Commit the `.cache/` manifest and processed images (defeats the purpose of gitignoring originals)
  - Build locally, push only `dist/` to a deploy branch
- Should the workflow also run `npm test` and `npm run lint` as a quality gate?
