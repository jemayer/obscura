# Deployment Guide

Obscura generates a plain `dist/` folder of static files — no application server, no runtime, no database. You can host it anywhere that serves files over HTTP.

## The One Thing to Know First

Your original photos are [gitignored](./adr/ADR-011-gitignore-originals.md) to keep the repository small — a portfolio of high-resolution images would make your repository enormous. That means CI services can't build the site from your repo alone; they don't have the source images.

The simplest approach: **build locally, deploy the output.** Run `npm run build` on your machine and push only the `dist/` folder. Every option below follows this pattern.

**Keep the `&&` between building and deploying.** It deploys only if the build succeeded. Most failed builds leave the last good site in `dist/`, but [some](cli.md#npm-run-build) leave it incomplete, and deploying that would take pages off your live site.

## rsync to Your Own Server

If you have a VPS, a shared host with SSH access, or any machine you can reach over the network, rsync is hard to beat. It compares files on both sides and only transfers what's changed — which matters when your `dist/` folder is hundreds of megabytes but you've only added a few new photos.

```bash
npm run build && rsync -avz --delete dist/ you@yourserver:/var/www/portfolio/
```

The `--delete` flag removes files on the server that no longer exist locally — so if you delete a gallery, rename a photo, or rename a post, the old files don't linger. (Obscura's build removes images of deleted or renamed photos from `dist/`; `--delete` takes care of the server.)

Upload methods that never delete remote files — some FTP clients or object-storage syncs without a delete option — leave old images online. Remove them on the server, or use a sync mode that deletes. The `-avz` flags preserve file attributes, show progress, and compress during transfer.

To redeploy after changes, run the same command again.

This is as straightforward as deployment gets: no platform accounts, no CLI tools to install, no build minutes to manage. If you can SSH into a server, you can deploy your portfolio.

## GitHub Pages

A good free option if you have a GitHub account. You need a repository of your own to publish to: create an empty one on GitHub, e.g. `my-portfolio`.

1. Set `base_url` in `site/config/site.yaml` to the address the site will have, including the repository name. Without it, links and images don't work:

   ```yaml
   base_url: https://YOUR-USERNAME.github.io/my-portfolio
   ```

2. Build, and push `dist/` to the `gh-pages` branch of that repository:

   ```bash
   npm run build && npx gh-pages -d dist --repo https://github.com/YOUR-USERNAME/my-portfolio.git
   ```

3. In the repository's settings, open **Pages** and choose the `gh-pages` branch as the source.

Without `--repo`, `gh-pages` pushes to the `origin` of your project folder. After a plain clone that is Obscura's own repository, where you can't push. If you work in a [fork](updating.md#optional-fork-instead-of-clone), `origin` is yours and you can leave `--repo` out.

With a [custom domain](#custom-domain), set `base_url` to that domain and add `--cname www.your-domain.com`: every deploy replaces the branch, including the file that holds the domain.

To redeploy after changes, repeat step 2.

### GitHub Actions (Requires Photos in CI)

If you want fully automated deploys on every push, `site/` must be committed and the CI runner needs access to your photos. This requires extra setup: a sync step from cloud storage, or Git LFS. For LFS, also remove the photo patterns (the lines starting with `site/content/photos/`) from `.gitignore`; otherwise the photos are never committed.

If you have that set up, create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v7
        with:
          lfs: true  # if using Git LFS for photos

      # Add your photo sync step here if not using LFS:
      # - name: Sync photos from cloud storage
      #   run: aws s3 sync s3://my-photos site/content/photos/

      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm

      - run: npm ci
      - run: npm run build

      - uses: actions/upload-pages-artifact@v5
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/deploy-pages@v5
        id: deployment
```

Enable GitHub Pages in your repository settings and set the source to "GitHub Actions".

## Netlify

If you'd like a CDN and instant rollbacks:

```bash
npm run build && npx netlify deploy --prod --dir=dist
```

The first time, the Netlify CLI will walk you through linking your project. After that, deploys are one command. Netlify gives you HTTPS, a global CDN, and deploy previews — all on the free tier.

## Cloudflare Pages

Cloudflare Pages offers fast global distribution and generous free limits:

```bash
npm run build && npx wrangler pages deploy dist
```

Same pattern — build locally, push the output. Cloudflare handles the rest.

## Netlify or Cloudflare CI (Requires Photos)

Both can also build the site themselves on every push. As with [GitHub Actions](#github-actions-requires-photos-in-ci), `site/` must be committed and your photos must be available in the build environment.

1. Connect your repository to Netlify or Cloudflare Pages
2. Set the build command to `npm run build`
3. Set the publish directory (Netlify) or output directory (Cloudflare) to `dist`

## Custom Domain

Whichever host you choose, set your `base_url` in `site/config/site.yaml` before building:

```yaml
base_url: https://www.your-domain.com
```

Then configure DNS with your hosting provider. Their documentation covers the specifics — it's usually a CNAME or A record.

## The Routine

Once you're set up, publishing new work follows the same rhythm:

1. Add photos to a gallery folder, write or update a blog post
2. Run `npm run sidecar` to fill in photo metadata
3. Build and deploy with your one-liner of choice: `npm run build && …`

Build on your machine, push the result, done.
