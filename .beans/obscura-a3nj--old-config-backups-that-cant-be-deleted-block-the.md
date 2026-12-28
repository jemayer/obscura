---
# obscura-a3nj
title: Old config backups that can't be deleted block the config change
status: completed
type: bug
priority: low
created_at: 2026-12-28T13:50:05Z
updated_at: 2026-12-28T13:57:03Z
---

Found in the review of PR #91 (obscura-qtes).

`backupConfigFile` (`src/config-edit.ts`) copies the file and then deletes the backups beyond the newest seven. If a deletion fails (e.g. no permission), the whole call rejects, although the new backup exists: `galleries.yaml` isn't changed and the editor reports an error. The toggle also doesn't remember the backup, so every retry makes another one.

- [x] A failed deletion of old backups no longer stops the change; a failed copy still does
- [x] Decide whether the user is told about it
- [x] Test with an old backup that can't be deleted

## Summary of Changes

A failed deletion of old backups no longer stops the change; the editor adds "Older backups there could not be deleted." to its message. A failed copy still stops it. Both editors build the message with `galleryToggledText`.
