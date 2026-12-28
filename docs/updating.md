# Updating Obscura

In your project folder (in a fork, [pull from upstream](#optional-fork-instead-of-clone) instead):

```bash
git pull
npm install
npm run build
```

Your content is never affected: `site/` isn't part of Obscura's repository ([what's yours and what's Obscura's](getting-started.md#project-structure)).

A normal build is enough: images stay cached, so it's much faster than `npm run build:clean` on big galleries. The [changelog](../CHANGELOG.md) says when an update needs a clean build.

Don't skip `npm install`: updates sometimes bring new packages (0.4.0 added the ones for the sidecar editor). If you forget it, every `npm run` command stops with `✗ Some dependencies are missing (…) — run npm install first.` Run `npm install`, then the command again.

## Optional: Fork Instead of Clone

If you'd like to version-control your content on GitHub — or contribute back to Obscura — you can fork the repository instead of cloning it directly. A plain clone works perfectly for most workflows.

1. Go to [github.com/jemayer/obscura](https://github.com/jemayer/obscura)
2. Click the **Fork** button (top-right corner)
3. On the "Create a new fork" page, choose your GitHub account as the owner
4. Optionally rename the repository (e.g. `my-portfolio`)
5. Click **Create fork**
6. Clone your fork instead:

```bash
git clone https://github.com/YOUR-USERNAME/obscura.git my-portfolio
cd my-portfolio
npm install
```

> **A fork of a public repository is always public.** Everything you commit is visible to everyone, including unlisted galleries, hidden photos' sidecars and the [GPS coordinates](content-model.md#location-data-gps) your camera saved in them. If you don't want that, keep `site/` out of your commits, or use a private repository of your own instead of a fork.

Add the original repo as an upstream remote to pull engine updates:

```bash
git remote add upstream https://github.com/jemayer/obscura.git
```

You now have two remotes:
- **origin** — your fork on GitHub (your content, your site)
- **upstream** — the original Obscura repo (engine updates, theme improvements)

When Obscura releases new features or bug fixes, pull them into your fork:

```bash
git fetch upstream
git merge upstream/main
npm install
npm run build
```

Conflicts are rare because your content (`site/`) isn't tracked in the upstream repo at all — only engine code changes come through. Custom themes in `site/themes/` are also yours, so they won't conflict with upstream updates to built-in themes in `themes/`.
