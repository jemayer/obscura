# Unlisted galleries in the sidecar editor, and `allow_config_edits`

Ticket: obscura-qtes. Follows obscura-ss7b (hidden photos in the sidecar
editor, PR #84) and obscura-cgf1 (`listed: false` for photos, PR #83).

## Why

Since 0.5.0 the sidecar editor hides and shows single photos, but a gallery's
`listed: false` still has to be typed into `galleries.yaml` by hand. The
maintainer wants the gallery question ("Which galleries?") to show which
galleries are unlisted and to switch them, the same way **h** switches a
photo.

That makes the editor the first tool that changes an existing configuration.
So the change comes with a guard: one setting in `site.yaml`,
`allow_config_edits`, that protects everything below `site/config/`, from
every tool, now and in future. And because a typo in a hand-written file
should never cost anything, the editor keeps backups of what it changes.

## Goals

- The gallery question shows, per gallery, whether it is unlisted and how
  many of its photos are hidden.
- **h** in the gallery question unlists or lists the gallery under the
  cursor, written to `galleries.yaml` at once.
- Before its first change to a config file in a session, the editor backs
  the file up; the newest 7 backups per file are kept.
- `allow_config_edits` in `site.yaml`: one switch, default on, that every
  tool writing below `site/config/` must respect. Recorded in an ADR, so it
  binds tools that don't exist yet.
- The step-by-step editor (`--plain`) can do the same.

## Non-goals

- Editing anything else in `galleries.yaml` (titles, descriptions, layout,
  order) or in `site.yaml`.
- Adding entries for photo folders that have none.
- A protection for `site/content/` (sidecars, posts): the switch is about
  configuration only. The editor keeps writing sidecars when it is off.
- Undo for gallery toggles beyond pressing **h** again.

## Anti-goals

- **Losing what the user wrote in `galleries.yaml`:** comments, order,
  quoting, blank lines and other keys must survive a toggle unchanged.
- **Writing config when the user said no**, including by a typo in the
  setting: an unreadable value counts as off.
- **Backups that pile up** or that delete anything but the editor's own
  backup files.

## Decisions taken with the maintainer

### Layout: marker column between name and count

```
  Which galleries?
  Incomplete: title, location, caption or tags still missing.

  ▸ Street           48 photos   ████████░░  12 incomplete
    Post Assets   ⊘   7 photos   ██████████  complete
    Landscapes        6 photos   ██████████  complete · 2 hidden
  ─────────────────────────────────────────────────────────────
    All galleries    61 photos   ████████░░  12 incomplete

  ↑↓ choose · Enter start · h hide/show · q quit
```

- Names start where they do today. After the padded name column comes a
  fixed slot for `⊘` (the photo list's marker for hidden photos), then the
  photo count as before.
- An unlisted gallery's name is dimmed (when not selected), as hidden photos
  are in the photo list.
- A gallery with hidden photos gets `· N hidden` after its status
  (`complete · 2 hidden`, `12 incomplete · 2 hidden`); not shown for 0. The
  "All galleries" row shows the total the same way and never a marker.
- Photo counts stay as they are: hidden photos are counted (they are the
  gallery's photos and can be edited).

### Toggle

- **h** toggles the gallery under the cursor. Unlisting writes
  `listed: false` into its entry; listing again deletes the `listed` key
  (the default is listed). An unreadable `listed` (e.g. `listed: 0`, which
  counts as listed and warns) is replaced the same way: h unlists.
- No confirmation. Pressing h again undoes it.
- The change is written at once, not when the editor closes.
- h writes the opposite of what the picker **shows**, not of what is on
  disk now: if another window changed the entry in between, a press meant
  to unlist still unlists. The picker then shows what was written.
  *(Builder's proposal, adopted.)*
- A status line under the list says what happened:
  - `Unlisted Post Assets: no longer on the gallery overview.`
  - `Listed Post Assets again.`
  - on the first write of the session, also where the backup is:
    `… · backup in site/config/.backups/`
  - on failure: `Could not change galleries.yaml: <reason>` (nothing else
    changes; the marker stays as it was).
- **h** on "All galleries" does nothing but say so in the status line
  (`Choose one gallery to hide or show it.`).
- Wording: a photo is *hidden*, a gallery is *unlisted*; both are
  `listed: false`. The key bar says `h hide/show` in both places.

### Backups

- Before the editor's **first** write to a given config file in a session
  (one run of `npm run sidecar`, including several visits to the gallery
  question via **g**), it copies the file as it is on disk to
  `site/config/.backups/<name>-YYYYMMDD-HHMMSS.yaml`, e.g.
  `galleries-20261228-163012.yaml` (local time). Later writes in the same
  session make no further backups.
- After a backup, only the newest **7** backups of that file are kept;
  older ones are deleted. "Backups of that file" means files in
  `.backups/` matching exactly `<name>-<8 digits>-<6 digits>.yaml`; nothing
  else in the folder is ever touched.
- The folder is created when needed.
- If the backup can't be written, the change isn't written either; the
  status line says why.
- Docs suggest adding `site/config/.backups/` to `.gitignore` for sites
  kept in git.

### `allow_config_edits` in `site.yaml`

- Default **true**. Only the YAML boolean `true` (or the key missing) allows
  edits. `false` turns them off.
- **Any other value** (`no`, `"false"`, `0`, `yes`, an empty
  `allow_config_edits:`) turns them **off** and warns. This deliberately
  differs from `listed`, where an unreadable value keeps the default: for a
  protection switch, a typo must never allow writes.
  Warning text (proposal): `site/config/site.yaml: allow_config_edits must
  be true or false, so tools won't change your configuration.` Detail:
  `Write allow_config_edits: true or false, without quotes.`
- **A `site.yaml` that isn't a mapping** (a list or a bare value at the top;
  the build then falls back to default settings) counts as unreadable too:
  edits off, with the same warning. An empty `site.yaml` has no key, so
  edits stay on. *(My call, from the rule "a typo never allows writes".)*
- The warning appears in `npm run build`, `npm run dev`, `npm run validate`
  (which today drops site config notices and needs the variant that returns
  them) and in the editor (see below).
- **Scope: everything below `site/config/`**: `site.yaml`, `galleries.yaml`,
  the `.backups/` folder, and any file or folder added there in future. A
  tool must not create, change or delete anything there when the switch is
  off.
- **Exceptions:** `npm run init`, `npm run migrate` and `npm run recover`
  only create a configuration where none exists yet (all three refuse or
  ask when one does), so they don't read the switch.
- The build never writes below `site/config/` and needs no change.
- **ADR** (next free number, ADR-022): the rule above, so that every future
  tool must follow it. `CLAUDE.md`'s Key Conventions gets one line pointing
  to it, so agents working on the code see it.

### When the switch is off, in the editor

- Markers, dimming and hidden counts still show: reading is always fine.
- With an unreadable value, the editor shows the warning when it starts,
  not only after **h**: the step-by-step editor prints it before its first
  question; the full-screen editor shows it in the gallery question's
  status line until the first key press (a line printed before the full
  screen opens would be wiped). *(My call.)*
- The key bar has no `h hide/show`.
- **h** puts the reason in the status line:
  `Changing galleries.yaml is turned off (allow_config_edits in site.yaml).`
  With an unreadable value:
  `allow_config_edits in site.yaml must be true or false; until then, configuration changes are off.`
- The step-by-step editor has no gallery toggle entry.

### Step-by-step editor (`--plain`)

The gallery question ("Which gallery?") gets one more entry at the end,
when the switch is on and there is more than one gallery to show:
**Hide or show a gallery…**. It asks which gallery (each option's hint says
`listed` or `unlisted`, plus the photo count), toggles it with the same code
and backup as the full-screen editor, reports it with `p.log` in the same
words as the status line, and returns to the gallery question. Unlisted
galleries are marked `⊘` in the gallery question's hints there too.

## When the toggle isn't offered

- **The gallery question isn't shown** (one gallery, or `--gallery` given):
  no toggle. With a single gallery, unlisting it would empty the overview;
  that is rare enough to leave to a hand edit.
- **`galleries.yaml` has no `galleries:` list** (the editor then runs on the
  built-in default, the `post-assets` gallery): there is nothing to write
  to. h says: `galleries.yaml has no galleries list to change.`
- **A slug appears twice** in `galleries.yaml`: the config loader keeps both
  entries today; the toggle changes the **first** entry with that slug, and
  the marker reflects that entry; both rows show that state and toggle
  that entry. (The loader doesn't reject duplicates today.)

## How it is built (maintainer-approved approach)

**Approaches considered:**

1. **A small config-edit module used by both editors** (chosen): one
   function to toggle a gallery's `listed` with `parseDocument` (the way
   `writeSidecarEdits` edits sidecars, keeping comments and order), one to
   make the per-session backup, one to read `allow_config_edits`. The
   picker only gets data and a callback. Testable without Ink, reusable by
   later tools, and the one place the ADR's rule is enforced.
2. Toggle logic inside the Ink picker: quicker, but the plain editor would
   duplicate it, and the "single switch" would live in UI code.
3. Rewrite `galleries.yaml` from the loaded `GalleryConfig`: simplest, but
   loses comments and formatting, which the anti-goals rule out.

**Shape (names are the builder's call):**

- `site.yaml` parsing: `SiteConfig` gets `allow_config_edits: boolean`
  (false when unreadable), and site config loading reports the unreadable
  value as a **warning** message. Loading has notices only today; it needs
  a warnings list, shown by build, dev and validate the way gallery config
  warnings are.
- A config-edit module: toggle a gallery's `listed` in the file on disk
  (read fresh each time, so edits made in another window between toggles
  aren't overwritten), the session's backup state, and one check function
  that every writer calls. The read of `galleries.yaml` for the picker also
  tells which entries have an unreadable `listed`, as today's loader warns.
- The picker gets, per gallery: listed or not, the hidden-photo count, and
  an optional toggle callback (absent when edits are off or there's nothing
  to write to). `GalleryCount` grows a `hidden` count from the targets'
  `listed`.
- The app keeps the gallery entries in state, so a toggle shows at once and
  survives **g** back to the question.
- A gallery toggle counts as a change for `--build`: the rebuild after
  editing runs if a gallery was toggled even when no sidecar changed. The
  final summary says so (e.g. `Unlisted 1 gallery.`), worded by the builder
  in the style of the existing summary.

## Documentation

- `docs/sidecar-editor.md`: the gallery question's new marker, counts and
  **h**; backups; the `--plain` entry; the switch, with a link.
- `docs/content-model.md`: `allow_config_edits` in the Site Configuration
  reference, and a short section "Protecting your configuration": what it
  covers (everything below `site/config/`), the exceptions, unreadable
  values, the backups folder and `.gitignore`.
- Example `site.yaml`: a commented-out entry with an explaining comment,
  under its own heading, e.g.

  ```yaml
  # --- Configuration changes ------------------------------------------------

  # Whether Obscura's tools may change the files in site/config/ for you.
  # Today that is the sidecar editor hiding and showing galleries in
  # galleries.yaml (it keeps backups in site/config/.backups/). Set to false
  # to make site/config/ hands-off for every tool. Default: true.
  # allow_config_edits: false
  ```
- ADR-022 and the `CLAUDE.md` line (see above).
- README: only if the sidecar screenshot is retaken; not required.

## Testing

- Toggle: comments, order and other keys survive; `listed: false` written
  and removed; unreadable value replaced; first of duplicate slugs.
- Backups: once per session per file; name format; only the newest 7 kept;
  unrelated files in `.backups/` untouched; no write when the backup fails.
- `allow_config_edits`: true, false, missing, and each unreadable form →
  off plus warning; warning shown by build and validate.
- Picker: marker column alignment with names of different lengths; dimmed
  unlisted name; hidden counts; h toggles and the status line; h on "All
  galleries"; no h in the key bar and the reason when off.
- Plain editor: the extra entry appears only when allowed; toggling returns
  to the gallery question.
- `--build`: a gallery toggle alone triggers the rebuild.

## Left to the builder

- Module and function names, and how the session's backup state is held.
- Exact wording of status lines and the summary, within the style of the
  existing ones.
- Whether `.backups/` is mentioned in the example site's `.gitignore`, if
  the example site has one.
