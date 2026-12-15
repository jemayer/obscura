---
# obscura-0lua
title: Interactive guided setup for npm run init
status: draft
type: feature
priority: normal
created_at: 2026-03-05T13:13:54Z
updated_at: 2026-03-05T13:13:54Z
parent: obscura-5mpy
---

## Problem

`npm run init` currently copies example files silently. A new user still has to manually open `site/config/site.yaml` and edit the title, base URL, and theme — values they definitely know at setup time. This is unnecessary friction in the onboarding flow.

## Requirements

- When `npm run init` runs, prompt the user interactively for essential settings:
  - Site title
  - Base URL (with a sensible default like `http://localhost:8080`)
  - Author/photographer name
- Write the answers directly into the generated `site/config/site.yaml`
- If stdin is not a TTY (CI, piped input), fall back to the current silent copy behavior
- Keep the flow short — no more than 4-5 questions. Respect the "not necessarily a developer" target user

## Considerations

- Could use a lightweight prompt library (e.g. `@inquirer/prompts`) or keep it dependency-free with readline
- The existing `src/init.ts` handles the scaffolding — this would extend it with an interactive layer on top
- Should still work if the user just hits Enter through everything (sensible defaults)
