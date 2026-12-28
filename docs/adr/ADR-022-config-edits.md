# ADR-022: One Switch Protects the Configuration

- **Date:** 2026-12-28
- **Status:** Accepted

## Context

Until 0.5.0, no Obscura tool changed an existing configuration: the build
only reads `site/config/`, and `npm run init`, `npm run migrate` and
`npm run recover` only create one where none exists yet. Since obscura-qtes,
the sidecar editor unlists and lists galleries by writing `listed` into
`galleries.yaml`. More tools may follow.

The files below `site/config/` are written by hand, often with comments, and
they decide what the whole site looks like. A user must be able to say "no
tool touches these files", once, and rely on it for every tool, including
ones that don't exist yet.

## Decision

**`allow_config_edits` in `site.yaml` is the one switch that protects the
configuration.** It covers everything below `site/config/`: `site.yaml`,
`galleries.yaml`, the backups in `site/config/.backups/`, and any file or
folder added there in future.

- **Default on.** A missing key or `allow_config_edits: true` allows tools to
  change files there; `false` forbids it.
- **An unreadable value turns it off.** Any value other than the YAML
  booleans (`no`, `"false"` in quotes, `0`, an empty `allow_config_edits:`),
  and a `site.yaml` that isn't a mapping, counts as off, and the build,
  `npm run dev`, `npm run validate` and the sidecar editor warn. This
  deliberately differs from `listed`, where an unreadable value keeps the
  default: for a protection switch, a typo must never allow writes. An empty
  `site.yaml` has no key and leaves edits on.
- **Every tool goes through `src/config-edit.ts`.** Code that creates,
  changes or deletes anything below `site/config/` must not write there
  itself: it uses the functions of that module, which check the switch
  first (today `createGalleryToggle`). A new kind of change gets a new
  function there, with the same check.
- **Exceptions:** `npm run init`, `npm run migrate` and `npm run recover`.
  They only create a configuration where none exists yet (all three stop or
  ask when one exists), so there is no switch to read.
- **Edits keep the file's text.** A tool changes only the text of the
  setting it changes (e.g. one `listed:` line) and leaves every other byte
  as it was: comments, order, quoting, line lengths and other keys.
  Re-serialising the parsed file is not allowed, because it reformats the
  whole file. Before writing, the result is parsed and compared with what
  was intended; if anything else would change, the tool writes nothing.
- **Backups.** Before a tool's first change to a file in a session, it copies
  the file to `site/config/.backups/<name>-YYYYMMDD-HHMMSS.yaml`; the newest
  7 backups per file are kept. Only files matching that pattern are ever
  deleted. If the backup can't be written, the change isn't made; if only an
  old one can't be deleted, the change is made and the user is told.

## Consequences

- Users get one place to make `site/config/` hands-off, and a typo there is
  safe.
- Every future tool that writes configuration has to use `src/config-edit.ts`
  and its check; `CLAUDE.md` points to this ADR so that agents working on the
  code see the rule.
- Sites kept in git get a `site/config/.backups/` folder after the first
  change; the docs suggest adding it to `.gitignore`.
- The build never writes below `site/config/` and needs no change.

## Addendum (2026-12-28): `recover --force` removed

Up to 0.5.0, "they only create a configuration where none exists yet" wasn't
quite true: `npm run recover -- <url> --force` wrote over an existing `site/`,
`site.yaml` and `galleries.yaml` included, without reading
`allow_config_edits` and without a backup. The option is gone (obscura-49bp),
so the exception above holds as written.

Recovered files are poorer than the originals (no GPS, not all settings), and
files that recovery didn't overwrite stayed in between. Moving `site/` away or
recovering into another folder covers every use, a second try after a recovery
that broke off included, and loses nothing.
