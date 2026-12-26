# A Richer Example Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npm run init` gives a lived-in example site: a second gallery `usa` with 8 photos, captions on all 14 photos, 3 more blog posts, the right mail address, and photos that are unmistakably all rights reserved.

**Architecture:** Content only, under `examples/default-site/site/`, plus `examples/default-site/PHOTOS-LICENSE.md` and a note in `README.md` (`LICENSE` stays pure MIT so GitHub still detects it). One guard test pins the licensing and the GPS stripping, so a later photo swap can't undo them silently. No source code changes.

**Tech Stack:** sharp (resize, EXIF), exifr (test), yaml (test), Vitest, Markdown + YAML content.

**Spec:** `docs/superpowers/specs/2026-12-26-richer-example-site-design.md`

**Ticket:** obscura-dsza. Commits end with `[obscura-dsza]`; commit only when the maintainer says so (CLAUDE.local.md), so the commit steps below are grouped at the end.

## Global Constraints

- Source photos: `~/Code/homepages/coma.photography.kiezkicker/site/content/photos/usa/` — **read only**.
- The 8 `usa` photos: `L1004811`, `L1004836`, `LIMG_8732`, `LIMG_8746`, `LIMG_8634`, `L1005072`, `L1005241`, `L1005554`.
- 1600 px on the long side, JPEG quality ~80, about 300 KB each; ~2.5 MB added in total.
- Keep camera EXIF (camera, lens, date, settings); **no GPS** in files or sidecars.
- Every example sidecar: `photographer: Jens Comiotto-Mayer`, `license: all-rights-reserved`.
- Contact address: `jens@obscura.md`.
- `sample` keeps its 6 photos unchanged (files untouched; sidecars get captions checked, photographer, license).
- Never touch untracked `site/` or the maintainer's sites.

## Review Focus

1. A photo file that still carries GPS after resizing (sharp's `keepMetadata`/`withMetadata` copies all EXIF) → the guard test reads every example JPEG with exifr and expects no latitude/longitude. (Task 1)
2. A sidecar without `license: all-rights-reserved` or `photographer` → guard test. (Task 1)
3. A shortcode in a post naming a photo that doesn't exist → hard build error; caught by the init + build check. (Task 5)
4. Two photos with the same slug across galleries (`sample-0x` vs `L100…`) making a bare shortcode ambiguous → posts use the `gallery/photo` form; build check. (Tasks 4, 5)
5. A YAML caption with `:` or `#` breaking the sidecar → quote captions; build check and guard test parse every sidecar. (Tasks 1, 3)

---

### Task 1: Guard test

**Files:**
- Create: `test/example-site.test.ts`

- [ ] **Step 1: Write the test** — for every `*.yaml` sidecar next to a JPEG under `examples/default-site/site/content/photos/*/` (skip `post-assets`):
  - `it('marks every example photo all rights reserved')`: parsed YAML has `license === 'all-rights-reserved'` and `photographer === 'Jens Comiotto-Mayer'`, and `gps_lat`/`gps_lon` are empty.
  - `it('ships example photos without GPS')`: `exifr.gps(file)` is `undefined` (or has no `latitude`) for every JPEG.
  - `it('has the usa gallery with 8 photos')`: `usa/` has exactly 8 JPEGs, each ≤ 1600 px on the long side (`sharp(file).metadata()`) and ≤ 600 KB.
- [ ] **Step 2: Run it** — `npx vitest run test/example-site.test.ts`. Expected: FAIL (no license/photographer yet, no `usa`).

### Task 2: The `usa` gallery photos

**Files:**
- Create: `examples/default-site/site/content/photos/usa/<8 stems>.jpg`
- Modify: `examples/default-site/site/config/galleries.yaml`

- [ ] **Step 1:** A throwaway script in the scratchpad (not in the repo) resizes each source with sharp: `.rotate().resize(1600, 1600, { fit: 'inside' }).jpeg({ quality: 80, mozjpeg: true })`, keeping EXIF but not GPS: `.withExif(...)` with the source's IFD0/ExifIFD camera, lens, date and exposure tags only (read them with exifr). Output to `usa/<stem>.jpg`, lower-case `.jpg`.
- [ ] **Step 2:** Verify: `exifr` shows camera/lens/date where the source had them, no GPS; sizes ~300 KB. `L1005241` has no EXIF in its source: copy date/camera/lens from `L1005240` only if that file has them, else leave it without (it then shows the build's EXIF summary line — acceptable).
- [ ] **Step 3:** Add to `galleries.yaml` after `sample`: `slug: usa`, `title: United States of America`, a one-sentence description, `listed: true`. Fix the "Adjiust" typo in `sample`'s description.

### Task 3: Sidecars and gallery intros

**Files:**
- Create: `examples/default-site/site/content/photos/usa/<8 stems>.yaml`, `usa/index.md`
- Modify: `examples/default-site/site/content/photos/sample/sample-0{1..6}.yaml`, `sample/index.md`

- [ ] **Step 1:** `usa` sidecars in the same field order as `sample-01.yaml`. Title, location, tags and EXIF fields from the source sidecars; a real title where the source says "Untitled"; a new caption (1–2 sentences, playful, no private details — drop the source's "Pirate Ship" caption); `photographer`, `license`; `gps_lat`/`gps_lon` empty.
- [ ] **Step 2:** `sample` sidecars: add `photographer`, `license`; check each caption, write one where missing. Quote captions containing `:` or `#`.
- [ ] **Step 3:** `usa/index.md` intro (2–3 sentences) and one line in both intros: the photos are © Jens Comiotto-Mayer, all rights reserved — replace them with your own before you publish.
- [ ] **Step 4:** `npx vitest run test/example-site.test.ts` — Expected: PASS.

### Task 4: Posts, contact, license note

**Files:**
- Create: `examples/default-site/site/content/posts/{a-week-in-wyoming-and-new-york,shooting-film-in-hamburg,why-every-photo-deserves-a-caption}.md`
- Create: `examples/default-site/PHOTOS-LICENSE.md`
- Modify: `posts/welcome.md`, `pages/contact.md`, `README.md`

- [ ] **Step 1:** Three posts, 250–400 words, front matter like `welcome.md` (title, date in 2026 before today and after welcome's 2026-02-28, tags overlapping photo tags such as `travel`, `film photography`, `monochrome`, `landscapes`, summary). Embed 2–4 photos each with `{{< photo "gallery/stem" >}}`. Topics per spec: the `usa` trip; film photos from `sample`; the sidecar workflow (`npm run sidecar`, captions), linking `docs/sidecar-editor.md` on GitHub.
- [ ] **Step 2:** `welcome.md`: "What's next" mentions both galleries and the © line. `contact.md`: `obscura@jns.digital` → `jens@obscura.md` (link text and `mailto:`).
- [ ] **Step 3:** `examples/default-site/PHOTOS-LICENSE.md`: the photographs in the example are © Jens Comiotto-Mayer, all rights reserved, and not covered by the MIT license; clones and forks of the repository excepted. `LICENSE` stays unchanged: extra text there breaks GitHub's license detection. `README.md` `## License`: `[MIT](LICENSE)` plus one sentence for the example photos.

### Task 5: Init and build check

- [ ] **Step 1:** Scratch project: `cp -c -R` the repo to the scratchpad without `site/`, `dist/`, `.cache/`; `npm run init`; `TERM=dumb npm run build`. Expected: no errors; 2 listed galleries, 4 posts.
- [ ] **Step 2:** Set `theme:` to `editorial`, `kiezkicker`, `newspaper` in turn, build, and screenshot home, the `usa` gallery, one post and one photo page with the headless Chromium; look at them (photographer and license shown, captions, tag links).
- [ ] **Step 3:** `npm run typecheck && npm run lint && npm run format:check && npm test` — Expected: all green. `du -sh examples/default-site` — about 3.2 MB + 2.5 MB.
- [ ] **Step 4:** Tick the ticket items; report to the maintainer with the screenshots and the texts for review. Commit only when told, then e.g. `test(examples): guard licensing and GPS of example photos [obscura-dsza]` and `feat(examples): usa gallery, captions, posts and all-rights-reserved note [obscura-dsza]`.
