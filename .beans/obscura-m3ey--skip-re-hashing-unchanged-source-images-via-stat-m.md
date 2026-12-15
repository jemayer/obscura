---
# obscura-m3ey
title: Skip re-hashing unchanged source images via stat (mtime+size) check
status: draft
type: task
priority: deferred
created_at: 2026-10-07T18:29:45Z
updated_at: 2026-10-07T18:29:45Z
---

Every build hashes each source photo in full (`computeFileHash`, src/image-cache.ts:49) to check the cache. On a warm rebuild this costs ~1 s per 1 GB of photos (measured ~830 MB/s). It matters mainly in `npm run dev`, where every watched change triggers a full `build()`.

Idea (like git's index): store `mtimeMs` + `size` in `CacheEntry`. If they match, trust the cached hash. Otherwise re-hash, and if the content hasn't changed, update the stored stat. Do NOT use mtime alone as the key: checkout, copy and rsync reset it, and tools that preserve mtime could serve stale images.

Limited benefit: EXIF extraction (src/exif.ts:148) reads every file per build anyway, so this saves only the hashing CPU, not the I/O.

**Trigger to pick this up:** users with large libraries report slow dev rebuilds. Before doing this, consider making dev mode skip image processing entirely when only non-photo files changed, which is likely the bigger win.

Origin: external code review (qwen3.6), validated 2026-10-07.
