# The Sidecar Editor

`npm run sidecar` is a terminal editor for the metadata your camera doesn't know: **title, location, caption, tags, photographer and license**, and whether a photo is [hidden](#hidden-photos). It shows your photos one by one with a preview, suggests what your other photos already use, and saves as you go.

Everything it edits lives in the sidecar YAML file next to each photo (`site/content/photos/street/morning-light.yaml` for `morning-light.jpg`). You can still edit those files by hand; the editor changes only the keys you edit and leaves the rest of the file exactly as it is.

## Quick start

After copying a batch of new photos into `site/content/photos/<gallery>/`:

```bash
npm run sidecar -- --build --filter incomplete
```

This builds the site (so every new photo has its sidecar and images), opens the editor on the photos that still miss something, and builds again when you quit, if anything changed.

To edit without building:

```bash
npm run sidecar
```

In the editor: **↑↓** move between photos, **Tab** goes into the fields, **Esc** back to the list, **u** undoes, **q** quits. Changes are saved as you go.

## The screen

```
 obscura · sidecar          Sample Gallery · 3 of 24 · by file name · undo: 2
╭────────────────────────────╮╭──────────────────────────────────────────────╮
│✓ Dune Morning              ││                                              │
│✓ Salt Flats               ⊘││               [ photo preview ]              │
│· ridge-at-dusk.jpg        ●││                                              │
│· tidepool.jpg              │╰──────────────────────────────────────────────╯
│· coastal-fog.jpg           │ ridge-at-dusk.jpg · FUJIFILM X-T5 · 2026-09-14 · 2…
│                            │ Title     Ridge at dusk
│                            │ Location  Dolomites
│                            │ Caption   ▏
│                            │ Tags      mountains  light
│                            │ Photo by  from EXIF, or site default (Jane Doe)
│                            │ License   site default (© All Rights Reserved)
│all photos                24│ Listed    yes
╰────────────────────────────╯
 Hid salt-flats.jpg
 ↑↓ photo · Tab fields · u undo · p copy previous · h hide/show · f filter
 s sort · n names · g galleries · q quit
```

- **Header:** the gallery you're editing (*all galleries* if you opened more than one), the photo's position in the list (`3 of 24`), the [sort order](#sorting), and how many changes you can undo.
- **Photo list** (left): one line per photo, its title or, until it has one, its file name; **n** shows [file names](#file-names) for all photos. With several galleries open, the photos are grouped under gallery headings.
  - `✓` title, location, caption and tags are all filled in
  - `·` at least one of them is missing
  - `●` changes on this photo that aren't saved yet
  - `⊘` the photo is [hidden](#hidden-photos); its name is dimmed
  - The bottom line names the filter and how many photos it shows (`missing caption   9 of 24`).
- **Preview** (right): the photo, in the right proportions (see [Photo previews](#photo-previews)).
- **Info line:** the file name, then camera, date, lens, focal length, aperture, shutter speed; read-only.
- **Fields:** title, location, caption, tags, photographer (*Photo by*), license, listed. The field you're in is highlighted.
- **Status line:** what just happened: `Saved …`, `Using the existing spelling “Hamburg, Germany”`, `Could not save …`, `Undid the change to …`. It has two lines; a longer message is cut with `…`.
- **Warnings:** problems in your configuration, such as a `listed` that isn't `true` or `false`, show below the editor in the build's words, for as long as the editor runs.
- **Key bar:** the keys that work right now, keys in colour. It changes when you're in a field or in the tags.

The editor needs at least 80×24 characters; on a smaller terminal it uses the [step-by-step editor](#step-by-step-editor). What gives way when space is short: [Narrow and short windows](#narrow-and-short-windows).

## Key reference

**Photo list**

| Key | Action |
|---|---|
| ↑ ↓ | previous / next photo |
| PgUp PgDn | ten photos up / down |
| Home End | first / last photo |
| Tab, Enter | into the fields |
| u | undo the last change |
| p | copy location and tags from the photo above |
| h | hide / show the photo |
| f | next filter |
| s | next sort order |
| n | file names / titles in the list |
| g | choose galleries |
| q, Esc | save and quit |
| Ctrl+C | save and quit, from anywhere |

**Fields:** see [Editing fields](#editing-fields); PgUp PgDn go to the same field on the previous / next photo. **Tags** add: ← select tag, Backspace/Delete remove it, comma add as typed. **License** adds: ←/→ switch, Enter type custom text. **Listed** adds: Space, ←/→ switch.

**Gallery question:** ↑↓ choose, Enter start, h hide / show the gallery ([unlisting galleries](#unlisting-galleries)), q or Esc quit.

## Choosing galleries

With more than one gallery, the editor first asks which one to edit:

```
╭────────────────────────────────────────────────────────────────────────╮
│                                                                        │
│  Which galleries?                                                      │
│  Incomplete: title, location, caption or tags still missing.           │
│                                                                        │
│  ▸ Street            48 photos   ████████░░  12 incomplete             │
│    Landscapes         6 photos   ██████████       complete · 2 hidden  │
│    Post Assets     ⊘  0 photos                       empty             │
│  ────────────────────────────────────────────────────────────────────  │
│    All galleries     54 photos   ████████░░  12 incomplete · 2 hidden  │
│                                                                        │
│   ↑↓ choose · Enter start · h hide/show · q quit                       │
│                                                                        │
╰────────────────────────────────────────────────────────────────────────╯
```

The bar shows how much of each gallery is complete, and how many of its photos are [hidden](#hidden-photos). **g** in the photo list brings this question back (your changes are saved first). To skip it, name the gallery when you start: `npm run sidecar -- --gallery street`, repeatable for several galleries.

### Unlisting galleries

An [unlisted gallery](content-model.md#unlisted-galleries-and-hidden-photos) (`listed: false` in `galleries.yaml`) is marked `⊘` and dimmed. **h** unlists the gallery under the cursor, or lists it again, and says so below the list:

```
Unlisted Post Assets: no longer on the gallery overview.
Original galleries.yaml backed up to site/config/.backups/
```

- The change is written to `site/config/galleries.yaml` at once: `listed: false` to unlist, the key removed to list again. Press **h** again to undo.
- Your comments and the order of the file stay as they are, and `galleries.yaml` is backed up before the first change of a session: see [Protecting your configuration](configuration.md#protecting-your-configuration).
- `allow_config_edits: false` in `site.yaml` turns this off: the markers still show, but **h** only says why. The same happens when `galleries.yaml` has no `galleries:` list.
- A `listed` in `galleries.yaml` that isn't `true` or `false` (say `listed: 0`) counts as listed, and the editor warns about it when it starts, as the build does. **h** on that gallery writes a correct `listed: false`.
- With `--build`, unlisting or listing a gallery counts as a change, so the site is rebuilt afterwards.
- With only one gallery, or with `--gallery`, there is no gallery question, so no **h** either: edit `galleries.yaml` by hand.

## Finding the work: filters

**f** in the photo list steps through:

1. **all photos**
2. **incomplete**: title, location, caption or tags missing
3. **missing title**, **missing location**, **missing caption**, **missing tags**
4. **hidden photos**: the photos with `listed: false`

A photo you just completed stays in the list until you switch the filter, so it doesn't disappear under your cursor. To start with a filter: `--filter incomplete` (or `title`, `location`, `caption`, `tags`, `hidden`).

## Sorting

**s** in the photo list steps through four orders:

1. **by file name** (default): as the files are named; with camera numbering, usually shooting order
2. **newest first**: by photo date, as the galleries on the site show them
3. **oldest first**: by photo date, in shooting order, handy for a series with **p**
4. **by title**: A–Z, ignoring case

Photos without a date (or title) come last, by file name. With several galleries open, each gallery is sorted on its own, under its heading. The cursor stays on the photo you're on. Filter and sort combine: **f** decides which photos are listed, **s** in what order. To start with an order: `--sort newest` (or `oldest`, `title`, `name`).

The photo date is the `date` in the sidecar, which the build fills in from EXIF.

## File names

**n** in the photo list switches it between titles and file names, for all photos, until you press **n** again or quit. Handy when many photos share a title such as "Untitled", to find a particular file, or to see the order **by file name** sorts by. Names too long for the list are shortened in the middle (`coma-photog…poly-00006.jpg`), so the number at the end stays visible. The title itself doesn't change.

The info line under the preview always starts with the file name of the photo you're on.

## Editing fields

**Tab** or **Enter** in the photo list goes into the fields, starting with the title. Each key has one job there:

| Key | In a field |
|---|---|
| **Tab** / **Shift-Tab** | next / previous field, keeping exactly what you typed |
| **↓** / **↑** | next / previous field; while a suggestion list is open, through the list |
| **PgDn** / **PgUp** | the same field on the next / previous photo; the photo you leave is saved, a tag you started typing is kept |
| **←** / **→** | inside the field: the text cursor, on into the tags, the license options, or listed yes/no |
| **Enter** | take the highlighted suggestion and go on; with none highlighted, keep what you typed |
| **Esc** | close the suggestion list, or back to the photo list |

Editing text works as usual: Backspace deletes before the cursor, Delete (fn+⌫ on a Mac) after it, ←→, Home/End (also Ctrl+A/Ctrl+E), and Ctrl+U clears the field. Pasting works; line breaks in pasted text become spaces.

**Clearing a field:** delete its text. The key is then written empty, so the site shows nothing for it. An empty [photographer](#photographer) is different: the site then takes the name from elsewhere.

### Title and caption

Plain text. A long caption wraps; while you're in it, you see the lines around the cursor, otherwise its first three lines.

### Location

While you type, the editor suggests locations your photos already use, in all galleries, with the number of photos using each:

```
Location  ham▏
          Hamburg, Germany (12)
          Hamelin, Germany (2)
```

- Once you type, the best match is highlighted: **Enter** takes it, **↓↑** pick another one, **Tab** keeps exactly what you typed.
- In a field you only pass through, nothing is highlighted, so Enter keeps its value.
- **One spelling per place:** the site treats `berlin` and `Berlin` as the same location. If you type a variant of a location other photos already use, the editor saves it in their spelling, shows `will be saved as “Berlin”` under the field, and says so in the status line after saving.
- With the field empty, the first suggestion is the previous photo's location (handy for a series).

### Tags

```
Tags      street  harbour  night  peo▏
          people (31)
```

- **Comma** adds exactly what you typed and you stay in the field for the next tag. **Enter** adds the highlighted suggestion (the best match once you type), or what you typed if nothing matches. **Tab** adds what you typed and moves on.
- Tags are always lowercase. Typing `Street` adds `street`.
- A tag that differs from an existing one only by hyphens is pointed out: `streetphotography` → `similar to street-photography`.
- **Removing tags:** **←** at the start of the input selects the last tag (`[night ✕]`), **←/→** move between tags, **Backspace** or **Delete** removes the selected one. **→** past the last tag, or typing, goes back to the input. Backspace with nothing typed removes the last tag directly.
- Whatever you typed but didn't add yet is added when you leave the field, including on Ctrl+C.

### Photographer

```
Photo by  from EXIF, or site default (Jane Doe)
```

For photos somebody else took. The editor suggests names your photos already use, as for the [location](#location): with the field empty, the previous photo's name comes first; once you type, **Enter** takes the best match and **Tab** keeps exactly what you typed. A name is always saved the way you wrote it.

While it is empty, the site shows the name from the photo's EXIF (Artist), or else `default_photographer` from [`site.yaml`](configuration.md#license-and-photographer); the editor says so in the field. New sidecars get the EXIF name filled in, so clearing it doesn't remove it from the site: type the name you want instead.

The photographer is optional: *incomplete* doesn't ask for it, and **p** doesn't copy it.

### License

```
License   ◂ site default (© All Rights Reserved) ▸
```

**←/→** go through *site default*, the Creative Commons licenses, *All Rights Reserved* and *custom text…*, and wrap around at either end.

- **site default** removes the license from the sidecar, so the license in `site.yaml` applies.
- On **custom text…** (or an existing custom license), **Enter** starts typing and **Enter** again keeps the text. **Esc** stops typing without changing anything.

### Hidden photos

```
Listed    ◂ no ▸
```

A photo with `listed: false` in its sidecar is [hidden](content-model.md#unlisted-galleries-and-hidden-photos): it is in no list, but its page is still built and public. **Space**, **←** or **→** in the Listed field switch between *yes* and *no*. Faster, for several photos in a row: **h** in the photo list hides or shows the current photo (↓ h ↓ h …).

- Hiding writes `listed: false`; showing removes the key. The change is saved like any other when you move on, and **u** undoes it.
- Hidden photos are marked `⊘` in the list; the **hidden photos** [filter](#finding-the-work-filters) shows all of them.
- A `listed` the build can't read, such as `listed: "false"` in quotes, shows as *yes* with a note, because the photo stays listed. Any change in the field writes a correct value.
- **p** doesn't copy whether a photo is hidden, and *incomplete* still means title, location, caption or tags missing, because a hidden photo's page is public.

## Series of photos

When several photos share a place and topic:

- **p** in the photo list copies location and tags from the photo above.
- An empty location field suggests the previous photo's location first.

## Saving and undo

- **Saving is automatic.** A photo's changes are written when you move to another photo, switch filter or gallery, quit, or press Ctrl+C. Only the keys you changed are written; the rest of the file stays exactly as it is, with its comments, spelling and line endings.
- **What you see is what is saved.** Numbers stay as you typed them: a title `007` never becomes 7. In the file such a text gets quotes (`title: "007"`), so that YAML keeps it. Changing the tags writes the whole list anew, one tag per line; comments between the tags are lost. Comments are safest [at the top of the file](content-model.md#notes-to-yourself).
- **u** in the photo list undoes the last saved change and jumps to that photo, as often as you like. If the current photo has unsaved changes, u drops those first. It brings back the old values; the quotes around them in the file may differ. The undo history starts fresh when you pick other galleries with g, and ends when you quit.
- **If a sidecar can't be written**, for example because the file is write-protected, the status line says so and the changes stay in the editor. Quitting tries again; anything still unsaved is listed when the editor closes (`✗ Not saved: tidepool.jpg (…)`) and the command exits with an error.

### Fields the editor can't read

```
Tags      street · can't be read, fix it in the file
```

A sidecar edited by hand can hold something the editor can't show, such as `tags: street, berlin` (not a list) or a tag like `- Berlin: Mitte` (the colon makes it something else in YAML). Saving would delete it, so the editor doesn't change that field, and **p** neither copies it nor copies over it. Everything else on the photo can be edited as usual. If the whole file can't be read because of a YAML error, that goes for all its fields, and the line under the preview says what is wrong and where. How to write such values: [Text, numbers and tags](content-model.md#text-numbers-and-tags).

## Photo previews

| Terminal | Preview |
|---|---|
| Ghostty, Kitty | the real photo |
| iTerm2, WezTerm | the real photo |
| other terminals with 24-bit colour | coloured blocks |
| other colour terminals | coloured blocks, 256 colours |
| `NO_COLOR` set, or `--no-preview` | none |

The editor asks the terminal for the size of its character cells, so landscape, portrait and square photos keep their proportions. A photo that can't be read shows `no preview`; the editor keeps working.

If the preview looks wrong (garbled characters, a stretched image, nothing at all), choose the kind yourself: `--preview=kitty`, `iterm`, `truecolor`, `256` or `none`. Checked in Ghostty, iTerm2 and Apple's Terminal; other terminals: tell us how it looks.

## Step-by-step editor

If you prefer answering prompts to a full-screen view, as in the sidecar editor up to Obscura 0.3.2, use `--plain`. Unlike the old editor, it shows a menu for each photo instead of walking through the four fields in a fixed order, and saves each change right away.

On a terminal smaller than 80×24, with `TERM=dumb`, or with `--plain`, the editor asks one question at a time:

```
◇  Photo 3 of 24 — ridge-at-dusk.jpg
│  [preview in coloured blocks]
│  FUJIFILM X-T5 · 2026-09-14 · 23mm · f/8 · 1/250s
│
◆  What now?
│  ● Edit title         Ridge at dusk
│  ○ Edit location      —
│  ○ Edit caption       —
│  ○ Edit tags          mountains, light
│  ○ Edit photographer  from EXIF, or site default (Jane Doe)
│  ○ Edit license       site default
│  ○ Hide photo         listed
│  ○ Next photo
│  ○ Previous photo
│  ○ Jump to photo…
│  ○ Undo last change
│  ○ Quit
└
```

It starts by asking which gallery (unless there's only one or you named it with `--gallery`) and which photos to edit, with counts (`Missing caption (9)`); `--filter` with anything but `all` skips that question. Each change is saved right away. The location and photographer prompts suggest what your photos already use and offer what you typed as the first choice; the tag prompt lets you pick existing tags and then add new ones, comma-separated. A caption or other text over several lines can't be edited here, because the prompts take only one line; the full-screen editor can. **Hide photo** (or **Show photo** for a hidden one) saves at once. In the gallery question, unlisted galleries are marked `⊘ unlisted`, and **Hide or show a gallery…** at the end unlists or lists one, as **h** does in the full-screen editor. When that isn't possible (`allow_config_edits: false`, or no `galleries:` list), it is marked `not available`, and choosing it says why.

## Options

```
npm run sidecar -- [options]

  --build              build the site first, rebuild after editing if anything changed
  --clean              with --build: start with a clean build
  --plain              step-by-step editor instead of the full-screen one
  --gallery <slug>     edit this gallery (repeatable); default: ask
  --filter <filter>    incomplete, title, location, caption, tags, hidden or all (default)
  --sort <order>       name (default), newest, oldest or title
  --preview=<kind>     kitty, iterm, truecolor, 256 or none (default: detected)
  --no-preview         same as --preview=none
```

**`--build`** builds the site first (with progress, as `npm run build`), so new photos have their sidecars and images. When you quit, it builds again if any sidecar changed; that build only re-renders pages, because the images are cached. If nothing changed, it says `Nothing changed, site is up to date.` If the first build fails, the editor doesn't open.

**Without `--build`**, the editor creates sidecars for new photos in the galleries you open; run `npm run build` afterwards to see your changes on the site.

## Narrow and short windows

- **Window made smaller than 80×24** while the editor runs: it says so and continues when the window is big enough again.
- **Photo list:** 30 characters wide at 80, a third of a wider window, up to 44.
- **Info line:** the end is cut off, never the file name.
- **Key bar:** wraps onto a second line.
- **Caption:** in a window about 80×24, it shrinks to one line while you're in the location, the tags or the photographer, to make room for the suggestions.
- **Warnings** take rows from the editor. In a window too short for them, the status line counts them instead (`⚠ 2 warnings: enlarge the window to see them, or run npm run validate.`).
- **Gallery question:** the bars are left out when they don't fit next to the counts.

## Troubleshooting

- **`npm run sidecar needs an interactive terminal`**: the editor doesn't run with its input or output redirected (pipes, CI). Run it in a terminal window.
- **“The terminal is too small”**: make the window at least 80×24, or use `--plain`.
- **The preview is garbled, stretched or missing**: choose it with `--preview=…` (see [Photo previews](#photo-previews)), or turn it off with `--no-preview`.
- **`Could not save …`**: the sidecar file is not writable, or was broken while the editor was open. Fix that, and edit the photo again.
- **`can't be read, fix it in the file`** next to a field: see [Fields the editor can't read](#fields-the-editor-cant-read).
- **`could not change … safely`**: the change would have altered another part of the file too, so nothing was written. Edit that sidecar by hand.
- **The editor closes with an error after choosing galleries**: their photos couldn't be read, or a missing sidecar couldn't be written (often a folder without write permission). The message names the cause.
- **Unlisting a gallery and the backup:** if the copy of `galleries.yaml` can't be written, nothing is changed. If only the oldest backups can't be deleted, the editor says so and saves the change anyway.
- **A location keeps its old spelling**: other photos use that spelling for the same place, and the editor keeps one spelling per place. To change it everywhere, edit the sidecars of those photos by hand.

The command exits with code 1 when it can't start (unknown option, no interactive terminal, broken config), when a build fails, when the chosen galleries can't be loaded, or when a sidecar couldn't be saved.
