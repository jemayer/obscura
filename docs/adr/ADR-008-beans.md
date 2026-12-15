# ADR-008: Beans for Project Ticketing

- **Date:** 2026-02-27
- **Status:** Accepted

## Context

Obscura needs a way to track work — epics, tickets, status, and sequencing. The tracking system should:

- Live in the repository alongside the code (no external service)
- Be human-readable and editable
- Support a simple workflow (open → in progress → done)
- Be committable to git so that project history includes planning history

Alternatives considered:
- **GitHub Issues** — external to the repo, requires network access, not version-controlled with the code
- **Plain TODO.md** — no structure, no status tracking, doesn't scale
- **Linear/Jira** — external services, overkill for a solo/small-team project

## Decision

Use Beans, a file-based ticketing system that stores tickets as files in the repository.

## Consequences

- Tickets are Markdown files — readable, editable, diffable
- The full project plan is version-controlled alongside the code
- Commit messages reference ticket IDs, creating a traceable link between planning and implementation
- No external dependencies or accounts needed
- The trade-off is no UI for board views or filtering — but for a project of this size, file-based tracking is sufficient

## Addendum (2026-12-15): Tickets kept in a private repository

The Obscura repository is public, but the backlog is not meant to be. The
beans config (`.beans.yml`) stays in this repository, while the tickets in
`.beans/` now live in a separate private repository. It is checked out at
`.beans/`, which this repository gitignores. The tickets are still
version-controlled, just not next to the code.

Maintainers still add ticket IDs to their commit messages. For other
contributors they are optional (see `CONTRIBUTING.md`), since they cannot see
the tickets.

## Addendum (2026-12-15, later): Open tickets back in this repository

On reflection, the backlog holds nothing that needs to be private, and keeping
it in a second repository cost more than it was worth: contributors could not
look up the ticket IDs in commit messages, and every ticket change needed its
own commit elsewhere. This repository starts fresh instead.

- `.beans/` is tracked here again, starting with the tickets that were still
  open (todo and draft).
- Completed and scrapped tickets up to this point stay in the private
  repository as an archive. Ticket IDs in older commit messages may point
  there.
- New tickets, and tickets completed from now on, live here.
