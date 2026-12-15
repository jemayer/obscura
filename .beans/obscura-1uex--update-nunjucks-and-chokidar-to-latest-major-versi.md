---
# obscura-1uex
title: Update nunjucks and chokidar to latest major versions
status: todo
type: task
priority: normal
created_at: 2026-03-20T18:25:55Z
updated_at: 2026-03-20T18:26:28Z
---

## Background

Current versions:
- **chokidar** 3.6.0 → latest 5.0.0 (major version jump, complete rewrite in v4)
- **nunjucks** 3.2.4 → last published April 2023 (Mozilla project, stable but aging)

Both are currently free of vulnerabilities and deprecation, but staying on old majors means missing fixes and eventually falling behind. `chokidar` is pinned at 3.x because `nunjucks` also depends on it — so these upgrades are coupled.

## chokidar 3.x → 5.x

chokidar 4.x/5.x is a complete rewrite:
- ESM-only (we already use ESM, so this is fine)
- API changes: `chokidar.watch()` returns a different type
- No more `fsevents` optional dependency management
- Simpler, smaller package

Used in two places:
- `src/dev.ts` — the watch-mode dev server
- `nunjucks` uses it internally for template watching (but we set `noCache: true` in `src/rendering.ts`, so nunjucks may not actually use chokidar at all)

### Risk
Medium. The dev server file watcher needs testing across platforms (macOS, Linux). The API surface we use is small (`chokidar.watch()` + `.on("change")`), so migration should be straightforward.

## nunjucks

nunjucks 3.2.4 is the latest release (April 2023). The project is maintained by Mozilla but has very slow release cadence. There is no newer major version to upgrade to.

### Action items
- Check if nunjucks uses chokidar at runtime in our configuration (we pass `noCache: true`, likely disabling the watcher)
- If nunjucks does not depend on chokidar at runtime, we can upgrade chokidar independently
- If nunjucks pins chokidar 3.x as a hard dependency, we may need to use npm overrides or wait for a nunjucks update
- Evaluate nunjucks alternatives (e.g., Eta, LiquidJS) only if nunjucks becomes a blocker — otherwise leave it

## Tasks

- [ ] Check whether nunjucks actually uses chokidar at runtime with our config
- [ ] Review chokidar 4.x/5.x changelog and migration guide
- [ ] Update chokidar in `src/dev.ts` and test file watching
- [ ] Handle nunjucks' chokidar dependency (override, or confirm it's not used at runtime)
- [ ] Test dev server on macOS and Linux
- [ ] Run full test suite and manual build verification
- [ ] Update package.json and lock file
