# Sidecar editor: show and toggle hidden photos — design

Ticket obscura-ss7b. Approved by the maintainer on 2026-12-28 (option C, with
a short marker and a wider list when there's room). Part of 0.5.0.

## Why

Since obscura-cgf1, `listed: false` in a sidecar hides a photo from every
list; its page is still built. The sidecar editor neither shows nor changes
it, so hiding a photo means opening the YAML file by hand, and in the editor
a hidden photo looks like any other.

## Goals

- See at a glance which photos are hidden, in the list and in the fields.
- Hide or show one photo quickly, also several in a row (↓ h ↓ h).
- Check what is hidden: a filter for it.
- The step-by-step editor can do the same (every Ink screen has a fallback).

Non-goals: hiding galleries (that's `galleries.yaml`), batch selection.

## Approaches

- **A. A Listed field only** — consistent, but slow for a batch.
- **B. A list key only** — fast, but the state isn't shown with the fields.
- **C. Both, plus a marker and a filter** — chosen by the maintainer.

For the marker, a word ("hidden") doesn't fit a 30-column list; the
maintainer chose a short marker plus a list that grows when there's room.

## Design

- **Listed field**, the sixth field, under License: `Listed    ◂ yes ▸` or
  `◂ no ▸`. Space, ← or → toggles. Tab, Shift-Tab, ↑↓, PgUp/PgDn and Esc
  work as in the License field. A change is a pending edit like any other:
  saved when leaving the photo, undoable with **u**.
- **`h` in the photo list** toggles the current photo's listed state, as a
  pending edit, then saves like any other field change does when the cursor
  moves. Status line: `Hid ridge-at-dusk.jpg` / `Showing ridge-at-dusk.jpg
  again`.
- **Marker:** a hidden photo's label is dimmed and followed by ` ⊘` (two
  columns, before ` ●` when both apply). The key bar's list hints gain
  `h hide/show`.
- **Filter:** **f** gets a last stop, `hidden photos`; `--filter hidden`
  starts with it. A photo shown again stays in the list until the filter
  changes (as with the other filters).
- **List width:** `listWidth(columns)`: a third of the width, at least 30
  (so 80 columns look as today), at most 44. The editor still needs 80×24.
- **Writing:** hiding writes `listed: false`; showing removes the key, like
  *site default* for the license. Everything else in the file stays.
- **Unreadable value** (`listed: "false"`, empty, a number): the photo is
  listed (as the build reads it); the field shows `◂ yes ▸ (listed: "false"
  isn't read; any change fixes it)` — a short note; the next toggle writes a
  correct value or removes the key.
- **Unchanged:** **p** copies only location and tags; *incomplete* still
  means title, location, caption or tags missing (a hidden photo's page is
  public).
- **Step-by-step editor:** a menu entry `Hide photo` / `Show photo` (hint:
  `listed` / `hidden`) that saves at once; the filter question lists
  `Hidden photos (n)`.

## Left to the builder

Component and helper names; the exact note text for unreadable values, as
long as it names the value and says the next change fixes it.
