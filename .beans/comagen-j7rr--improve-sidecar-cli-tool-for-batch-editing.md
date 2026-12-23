---
# comagen-j7rr
title: Improve sidecar CLI tool for batch editing
status: completed
type: task
priority: low
created_at: 2026-03-01T13:15:07Z
updated_at: 2026-12-23T11:59:23Z
---

The CLI tool for handling our sidecar YAMLs shoud have an edit mode where it
shows the picture with all of its current sidecar data, together with a quick
option to skip or edit. This would make for a great maintenance mode!

## Summary of Changes

Delivered by obscura-lt6v (full-screen sidecar editor): each photo is shown with a preview and all its current sidecar data. Free movement between photos (↑↓, filters such as incomplete or missing caption) covers skipping, and Tab goes straight into editing. See docs/sidecar-editor.md.
