---
# obscura-4n29
title: 'Review the user documentation: correct, complete, dense, inviting'
status: completed
type: task
priority: normal
created_at: 2026-12-28T15:33:43Z
updated_at: 2026-12-28T16:59:05Z
---

Analysis first, no doc changes. Findings go into this ticket; the maintainer then picks what to do, split into a few PRs (factual errors first).

Scope: README, docs/*.md, PRD, CONTRIBUTING, theme READMEs, example site texts. Light check of ADRs (status, contradictions). Not: old changelog entries, docs/superpowers/ (only: should it stay public?).

- [x] Facts: compare with code, run the instructions in a scratch copy
- [x] Gaps: commands, flags, config keys, sidecar fields, shortcodes; user tasks
- [x] Redundancy and density
- [x] Tables
- [x] Screenshots
- [x] README appeal
- [x] Links, anchors, terms, alt text
- [x] GitHub page (About box, social preview, issue templates)
- [x] Findings written down, with location, action and priority

## Findings (2026-12-28, checked against `main` at 4f68e13)

How: read the docs in scope next to the code, followed the Quick Start in a scratch copy, provoked the documented errors, ran `npm run recover` against a local build, rendered the example site in all three themes, checked all links. Priority: **1** misleads or blocks users, **2** clear improvement, **3** polish.

### A. Wrong or outdated

- [x] **A1 (1)** `docs/deployment.md`, GitHub Actions workflow: Node 20, but Obscura needs 22+. The deploy job lacks the `github-pages` environment that `actions/deploy-pages` asks for, and the action versions are old (`checkout` v4, now v7; `upload-pages-artifact` v3, now v5; `deploy-pages` v4, now v5). It also has to say that photos are gitignored, so Git LFS needs a `.gitignore` change.
- [x] **A2 (1)** `docs/deployment.md`, GitHub Pages: `npx gh-pages` pushes to `origin`. After the plain clone from the README, that is `jemayer/obscura`, where users can't push. Needs an own repository as remote. It also never says to set `base_url` to `https://USER.github.io/REPO/`; without it links and images break in the sub-path. `--cname` for a custom domain is worth a line.
- [x] **A3 (1)** `docs/getting-started.md` "A Note on Photos and Git" and ADR-011: "the build will warn about sidecars that reference missing images". It doesn't (obscura-iuef). Fix the code or drop the sentence.
- [x] **A4 (1)** `docs/cli.md`, `recover` claims more than it does: gallery `layout` is lost (obscura-72c6), image breakpoints are never recovered (no code for it), and a gallery's `description` is lost when it has an `index.md`. Also lost, and not listed under "What it does not extract": `recent_shots_count`, `gallery_default_layout`, `photo_display_fields`, `lightbox_display_fields`, `images`. None of this appears in `recovery-report.md`. Sites that use the defaults look the same after recovery, so it is easy to miss.
- [x] **A5 (1)** `docs/content-model.md`, Photo Shortcode, and PRD "Error Handling": "a non-existent slug causes a build error" holds for posts only. In a page the photo silently disappears (HTML comment); in a gallery's `index.md` the shortcode shows up as raw text. See F2.
- [x] **A6 (2)** `docs/getting-started.md` step 2: `init` creates "a sample gallery, pages, and a blog post"; it is two galleries plus `post-assets` and four posts. "You can skip this step" isn't true as written: without `site.yaml` and `galleries.yaml` the build fails.
- [x] **A7 (2)** `docs/content-model.md`, Site Configuration: the "Required" column says "yes" for settings that all have defaults. Nothing in `site.yaml` is required; an empty config builds.
- [x] **A8 (2)** `docs/content-model.md`, Blog frontmatter: `tags` is marked required; it is optional.
- [x] **A9 (2)** `docs/content-model.md`, Gallery Content: a gallery's `index.md` is shown "between the title/description and the photo grid"; in all themes it replaces the description.
- [x] **A10 (2)** PRD: video files are "a hard build error" (they are ignored); photo cards show "location, camera, date" (no date).
- [x] **A11 (3)** `docs/cli.md`: sample output lacks the `→ ` before "Image cache" and "Removed"; `npm run lint` covers tests and themes too, not only `src/`.
- [x] **A12 (3)** `docs/getting-started.md`, Project Structure: `themes/` lists only `editorial`. The YAML example has unquoted texts, against our own advice in the content model.
- [x] **A13 (3)** `docs/content-model.md`: `gallery_default_layout` and `layout` have no effect in Newspaper; only that theme's README says so.

### B. Missing

- [x] **B1 (1)** Homepage text: `site/content/pages/index.md` is a feature of every theme, but the content model doesn't mention it.
- [x] **B2 (1)** Portrait photos that rely on the EXIF orientation tag (straight from a phone or camera) come out sideways (obscura-211s). Needs a fix, or a known-limitations note until then.
- [x] **B3 (2)** Photo order: galleries sort newest first by date. The only mention is an aside in the sidecar editor guide.
- [x] **B4 (2)** Which Markdown works: no tables, strikethrough, footnotes or bare links; raw HTML works.
- [x] **B5 (2)** Privacy: GPS coordinates go into the sidecars but never onto the site. Sidecars can be committed, and a GitHub fork of a public repo is public. "Fork Instead of Clone" should say so.
- [x] **B6 (2)** Post tags get no tag page of their own, only photo tags do. Posts have no drafts: a future date is published at once.
- [x] **B7 (2)** `docs/theming.md`: missing filters `slugifylocation` (used in its own example), `licenselabel`, `licenseurl`; missing global `nav_items`, which every theme needs; per-page variables only as "refer to the editorial theme". Issue #82 shows users look for exactly this.
- [x] **B8 (2)** `docs/cli.md`: `init`, `migrate`, `format:check`, `test:watch` missing.
- [x] **B9 (2)** Common Errors: missing config or `galleries.yaml`, YAML colon error, `page:` not found in the navigation, missing packages, port in use.
- [x] **B10 (2)** Supported systems (macOS, Linux, Windows): nowhere stated. Only the maintainer can say what was tried; CI runs Linux only.
- [x] **B11 (3)** `.gitignore` only covers lower-case extensions: on Linux, `IMG.JPG` is not ignored.

ADRs: no decision seems to be missing. ADR-011 is contradicted by the code (A3).

### C. Redundant: one source of truth each

- [x] **C1 (2)** Sidecar options: identical block in `cli.md` and `sidecar-editor.md`. Keep it in the guide.
- [x] **C2 (2)** Unlisted/hidden: explained in full in the content model, again in its Gallery Configuration, the PRD, the sidecar guide and `cli.md`. Keep the table, link from the rest.
- [x] **C3 (2)** "`site/` is yours, updates don't touch it": five times in Getting Started alone, plus README. Project tree in both README and Getting Started.
- [x] **C4 (2)** PRD repeats the content model (sidecar template, shortcodes, galleries), the CLI list, the error table and CONTRIBUTING's testing rules. Shorten only under the rule "Agents read these docs too" below: replace what another doc says in full by a link, keep what only the PRD says.
- [x] **C5 (2)** Recovery: README explains details that `cli.md` has too. Two sentences and a link are enough.
- [x] **C6 (3)** CONTRIBUTING, Build Output: each example appears in the table and again below. Only the double example may go; the kinds, their format and when to use them stay.
- [x] **C7 (3)** Copying a theme is explained in the theming guide and in two theme READMEs; `images:` appears three times in the content model.

### D. Denser

- [x] **D1 (2)** Split `content-model.md` (3,700 words): photos, galleries, posts and pages stay; site settings become `configuration.md`. Today "Protecting Your Configuration" sits between galleries and blog posts.
- [x] **D2 (2)** `sidecar-editor.md` (3,300 words): move the key reference up, move edge cases (backup failures, narrow windows) to the end or drop them.
- [x] **D3 (2)** `getting-started.md`: move the fork section to the deployment or an "Updating" page; it is as long as the steps.
- [x] **D4 (3)** `deployment.md`: Netlify and Cloudflare CI sections say the same thing twice.
- [x] **D5 (3)** `theming.md`: separate "use and tweak a theme" from "write a theme".

### E. Tables

- [x] **E1 (2)** Site settings: 5 columns and paragraphs inside cells (`language`, `allow_config_edits`), hard to read on GitHub. Drop "Required" (A7), one short sentence per cell, details below.
- [x] **E2 (2)** Unlisted/hidden: useful, but cells hold several sentences. Shorten.
- [x] **E3 (3)** Better as a sentence or list: page frontmatter (one row), sort orders (empty header cell), `allow_config_edits` values, release overview.
- Fine as they are: sidecar fields, image sizing, name to slug, navigation URLs, template filters, key tables, recovery hooks.

### F. Bugs found on the way (own tickets)

- [x] **F1 (1)** (moved to obscura-fqlw) A sidecar with broken YAML is silently ignored: `build` and `validate` report nothing and the photo loses its title, caption and tags. Contradicts "never pass silently".
- [x] **F2 (1)** (moved to obscura-xrzq) Unknown shortcodes in pages vanish silently; shortcodes in gallery `index.md` aren't rendered (A5).
- [x] **F3 (2)** (moved to obscura-06x4) Silently ignored in `site.yaml`: misspelled setting names, layout and display-field values, social platforms. (`hero_image`: obscura-vurt.) `validate` also misses a broken `page:` link that fails the build.
- [x] **F4 (3)** (moved to obscura-ga14) `logo-light.svg` / `logo-dark.svg` are copied into every site, but no theme uses them. Remove or bring back.

### G. Screenshots

- [x] **G1 (1)** All three theme screenshots (20 and 21 December) show the old example site with one gallery; Newspaper's even shows the typo "Adjiust". A new user gets a different hero photo and two galleries.
- Sidecar editor: current (28 December, keys and fields match the code).
- [x] **G2 (3)** Project homepage: headline and menu still match the live page; not compared pixel by pixel. See H1.

### H. README

- [x] **H1 (1)** Lead with sites Obscura makes: the three themes side by side, linked to the live demos `obscura.md/demo/editorial/`, `/kiezkicker/`, `/newspaper/`. They run 0.5.0, and no doc links them. The current hero shows the project homepage, which isn't an Obscura site.
- [x] **H2 (1)** Quick Start right after that, with "Node.js 22 or later" (missing today).
- [x] **H3 (2)** Features: ten long bullets, some technical (`srcset`, `images.max_dimension`). Six short ones about what the photographer gets.
- [x] **H4 (2)** Drop the project tree, shorten recovery (C3, C5). Link coma.photography as a real site.
- [x] **H5 (3)** Tone: "wild frontmatter gymnastics", "Get back in the driver's seat!" next to matter-of-fact docs. Keep "Less webpack, more f-stop".

### I. Example site

- [x] **I1 (1)** `contact.md` ships the maintainer's address (jens@obscura.md) into every new site. Use a placeholder.
- [x] **I2 (3)** The homepage intro and title advertise Obscura; fine for a demo, but nothing says "replace this text".

### J. Links, wording, GitHub

- Internal links, anchors and external links: all fine. One relative link in an example post works on the site, not on GitHub; leave it.
- [x] **J1 (3)** README link texts and alt texts are fine; Newspaper's README has a weaker alt text than the theming guide.
- [x] **J2 (2)** GitHub: website and topics empty, no social preview, no issue templates (bug, theme or site question).
- [x] **J3 (3)** `docs/superpowers/` (37 plans and specs) sits between the user docs. Suggestion: leave it, and add `docs/README.md` as an index of the user docs.

### Not checked

The sidecar editor wasn't operated by hand (options, filters, sort orders, keys and preview rules were compared with the code). Theme READMEs were read, not verified line by line. Deploying to GitHub Pages, Netlify and Cloudflare wasn't tried.

## Suggested pull requests

1. **Facts:** A1–A13, I1, B1, B2 as a note
2. **README and screenshots:** H1–H5, G1, C5, J2
3. **Structure:** C, D, E, and B3–B9 while the files are open
4. **Bugs:** F1–F4 as separate tickets

## Agents read these docs too (maintainer, 2026-12-28)

Shortening must not lose information an AI agent needs. For every section that is cut or moved (C, D, E):

1. **Move, don't delete.** Before a passage goes, check that its target says the same: every rule, default, limit, exception and reason. If not, add it there first.
2. **Leave a link** where the passage was.
3. **Reasons count as information.** "Why" and "deliberately not" often exist only once, mostly in the PRD.
4. **Keep the names agent files point to**, or update the pointers in the same PR. `CLAUDE.md` names: PRD "Design Principles", CONTRIBUTING "Build Output" and "Error Policy", theming "Rules Every Theme Must Follow", `docs/cli.md`, `docs/adr/README.md`. `src/messages.ts` names CONTRIBUTING "Build Output"; the release skill names `docs/releasing.md`.
5. **The PR lists each removed passage** and where its content is now.

Only in the PRD, so it stays (or gets a new home first): vision, target user, goals, non-goals, design principles, the idea behind `post-assets`, no slug field in sidecars, posts and photos as many-to-many, the route table, "originals are never copied to `dist/`", the lightbox's "View details" link, the mandatory test coverage list, future epics.

## Tickets for the bugs

- F1: obscura-fqlw
- F2: obscura-xrzq
- F3: obscura-06x4
- A4 (recovery report, description): obscura-fl96
- F4: obscura-ga14

## Done: facts (2026-12-28)

A1-A13, B1, B2 (as a known limitation), B10 and I1. The docs describe today's behaviour; the fixes in obscura-iuef, obscura-211s, obscura-xrzq, obscura-72c6 and obscura-fl96 have to update them again. Systems: used on macOS, CachyOS and Omarchy; Windows untested. The gh-pages command was tested against a local repository, the Actions workflow only for valid YAML.

## Done: README and screenshots (2026-12-28)

H1-H5, G1, G2 (homepage screenshot removed), C5, J1. Open from this part: J2 (website, topics, social preview, issue templates), which needs the maintainer's OK.

**Removed from the README, and where it is now:** project tree: `docs/getting-started.md`, "Project Structure". `images.max_dimension`, breakpoints, WebP: `docs/content-model.md`, "Image Sizing". Recovery details, generator tag, fallbacks: `docs/cli.md`, `recover`. sharp and PhotoSwipe: PRD, "Tech Stack". Shortcode syntax: `docs/content-model.md`, "Photo Shortcode".

**Taking the theme screenshots again:** example site from `npm run init`, light mode, 1440x1000, homepage of each theme, JPEG quality 85. Editorial's title fades in, so wait about a second.

**Checked again (2026-12-28):** every technical detail removed from the README was searched for in the other docs. Two were lost (link to sharp, "no JavaScript frameworks") and are back in the README's "Under the hood". Only in the README and PRD, so mind this when shortening the PRD (C4): sharp and PhotoSwipe as the tools used, keyboard and swipe navigation.

**GitHub page (J2), 2026-12-28:** website and topics are set. The social preview image is uploaded and checked. Open: issue templates.

## Done: missing docs (2026-12-28)

B3-B9 and B11. Checked in a scratch copy of the example site: photo order, Markdown extensions, a post dated 2099, the `drafts/` subfolder, EXIF data in the generated images, and every new entry in Common Errors.

**Where it is:** photo order, GPS, tags and drafts, Markdown: `docs/content-model.md`. Public forks: `docs/getting-started.md`. Navigation, variables per template, object fields, filters: `docs/theming.md`. Commands and errors: `docs/cli.md`. `.gitignore` now matches both cases (addendum in ADR-011).

**Moved in `docs/theming.md`:** `galleries` on the homepage and `post_photos` went from "Template Variables" to "Page-Specific Variables".

**Noticed (obscura-99jx):** a missing `galleries.yaml` ends in a raw ENOENT message, and a YAML error doesn't name its file. Common Errors explains both; better messages would make those entries shorter.

## Done: structure and density (2026-12-28)

C1-C7, D1-D5, E1-E3. New: `docs/configuration.md` (all of `site.yaml`) and `docs/updating.md` (updates, fork). `docs/content-model.md` keeps a short "Site Configuration" section, because the changelog and old release notes link to it.

**Removed or moved passages, and where the content is now:**

| Was in | Passage | Now in |
|---|---|---|
| content-model | Site settings, image sizing, display fields, navigation, social links, "Protecting Your Configuration" | configuration.md |
| content-model | "Full example" of `site.yaml` | example site's `site.yaml`, linked from configuration.md |
| content-model | Long cells of the unlisted/hidden table | list "Things to know" below it |
| getting-started | Fork section, notes on updating | updating.md |
| getting-started | Copying a theme | theming.md, "Customising a Built-in Theme" |
| cli | List of sidecar options, exit codes | sidecar-editor.md, "Options" and "Troubleshooting" |
| sidecar-editor | Backups of `galleries.yaml` | configuration.md, "Protecting Your Configuration" |
| sidecar-editor | Edge cases of small windows, failed backups | same guide: "Narrow and short windows", "Troubleshooting" |
| deployment | Netlify CI and Cloudflare CI | one shared section |
| PRD | Sidecar template, `galleries.yaml` and frontmatter examples, what `listed: false` does | content-model.md |
| PRD | Image defaults, extra variant at the source width | configuration.md, "Image Sizing" |
| PRD | EXIF warning format, list of commands | cli.md |
| CONTRIBUTING | "Example" column of the message table | the full examples below it |
| Editorial and Kiezkicker READMEs | Commands for copying the theme | theming.md |

Checked by script: every inline code term and number of the old texts is still in the new ones (except values in dropped examples), and all relative links and anchors resolve.

**Still open in this ticket:** I2, J2 (issue templates), J3 (`docs/README.md`). F1-F4 have their own tickets.

## Done: rest (2026-12-28)

I2: the example homepage text says that it is example text and where to replace it, as do the comments in `site.yaml`, the end of `npm run init` and Getting Started ("Homepage and Pages"). J2: issue forms for bugs and for questions; blank issues stay on, for ideas and the "Show Us Your Site" links. J3: `docs/README.md` is the index; `docs/superpowers/` stays, described there as a record that isn't updated.

After the merge, check on GitHub: both forms appear at issues/new/choose, and the "Show Us Your Site" link still opens an empty issue with the title "My site: ".

## Summary of Changes

The user docs were checked against the code and corrected, gaps filled, repetitions removed, site settings and updating split into files of their own, and the README rebuilt around the themes and live demos (PRs #96 to #99, and this last one). The bugs found on the way are not fixed here: obscura-fqlw, obscura-xrzq, obscura-06x4, obscura-fl96, obscura-ga14, obscura-99jx.
