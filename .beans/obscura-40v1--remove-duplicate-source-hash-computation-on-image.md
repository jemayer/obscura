---
# obscura-40v1
title: Remove duplicate source hash computation on image cache miss
status: todo
type: task
priority: low
created_at: 2026-10-07T18:29:45Z
updated_at: 2026-10-07T18:29:45Z
---

On a cache miss, `processAllPhotosWithCache` (src/image-cache.ts:152) re-computes the SHA-256 of the source file even though `processPhotoWithCache` (src/image-cache.ts:98) already computed it. The full file is read and hashed twice for every new or changed photo.

Origin: external code review (qwen3.6), validated 2026-10-07.

## Todo
- [ ] Have `processPhotoWithCache` return the computed cache key in `CachedProcessResult`
- [ ] Use it in `processAllPhotosWithCache` instead of re-hashing (also drop the duplicate `computeParamsHash` call)
- [ ] Test: a cache miss computes the source hash only once
