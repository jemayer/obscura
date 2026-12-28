---
# obscura-dqhl
title: Process photos concurrently with an auto-sized worker pool
status: todo
type: feature
priority: deferred
created_at: 2026-10-07T18:38:02Z
updated_at: 2026-12-28T01:18:18Z
---

Image processing is fully sequential (`src/image-cache.ts:137`, `processPhoto`), and is also capped by Node's libuv threadpool, which defaults to 4 threads and runs all sharp work. Running several photos at once is the single biggest build-speed improvement available.

## Measurements (2026-10-07, M-series Mac, 10 cores = 8 performance + 2 efficiency, 64 GB; 16 × 24 MP JPEG, breakpoints [400,800,1200,2400] + thumbnail)

| Setup | ms/photo | Peak RSS |
|---|---|---|
| Current (sequential) | 810 | 141 MB |
| Variants in parallel within one photo | 480 | 191 MB |
| 4 photos at once (pool capped at 4 threads) | 211 | 450 MB |
| 8 photos at once, UV_THREADPOOL_SIZE=8 | 115 | 880 MB |
| **8 photos at once, threadpool 8, sharp.concurrency(1)** | **114** | **463 MB** |
| 12 photos at once, threadpool 12 | 130 | 1170 MB |

Findings:
- The libuv threadpool (default 4) is the hidden ceiling. Without raising it, more concurrency doesn't help past 4.
- Throughput peaks at about the number of performance cores and drops a little beyond that.
- With photo-level parallelism, libvips' own per-operation threading adds nothing. `sharp.concurrency(1)` halves memory at the same speed.
- Running photos concurrently with variants sequential inside each photo gives the full gain, so no Promise.all over variants is needed. That keeps memory per worker bounded at about 60 MB for 24 MP (more for larger sources).

## Design
- Default concurrency: `os.availableParallelism()`, capped by memory: `floor(memoryBudget / ~150 MB)`, where memoryBudget = 50% of `process.constrainedMemory()` (cgroup/container limit) when set, else of `os.totalmem()`. Minimum 1.
- Override for the machine (not site config, since it's machine-specific, not site content): `OBSCURA_CONCURRENCY` env var and/or a `--concurrency N` CLI flag. `1` restores sequential behaviour.
- When concurrency > 1: `sharp.concurrency(1)`, and `UV_THREADPOOL_SIZE` >= concurrency. This must be set before the threadpool's first use, i.e. at the very top of the CLI entry, before any async fs call. Respect an existing user-set value.
- Keep result ordering and cache-manifest writes deterministic (collect results, then write the manifest once, as today).
- Log the chosen concurrency in the build output so users can see it.

## Todo
- [ ] ADR: build concurrency model (pool size, threadpool, libvips threads)
- [ ] Concurrency resolver (auto default + env/flag override) with unit tests
- [ ] Set UV_THREADPOOL_SIZE + sharp.concurrency at CLI startup
- [ ] Bounded worker pool (not chunked Promise.all batches, which wait for the slowest photo per batch) in `processAllPhotosWithCache`
- [x] Delete `processAllPhotos` (src/image-processing.ts:150): dead code, no callers or tests (done in obscura-yofz)
- [ ] Ensure warnings/errors from a failing photo still fail the build cleanly (no unhandled rejections from sibling workers)
- [ ] Tests: results identical for concurrency 1 vs N; manifest deterministic
- [ ] Docs: build performance section explaining the default, the override, and the advice below

## User-facing advice (for docs)
- The default fits most machines, so leave it alone.
- Low-RAM machines or small CI runners (≤ 2 GB): set OBSCURA_CONCURRENCY=2 or lower.
- Very large sources (> 50 MP, panoramas): memory per worker grows with pixel count, so lower the concurrency if the build gets killed or swaps.
- Laptops on battery or when you want the machine to stay responsive: set it to half your cores.

Origin: external code review (qwen3.6) point 2, validated and benchmarked 2026-10-07.

## Deferred (2026-12-11)

The maintainer decided to skip this for now. Context: full re-encodes (e.g. after pipeline changes) take ~3–4 min for ~320 photos on one core; obscura-z4xj made naming-only changes cheap (rename instead of re-encode), which removes the most likely trigger.
