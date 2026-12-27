---
# obscura-mahy
title: Warn when a photo folder isn't in galleries.yaml
status: todo
type: feature
created_at: 2026-12-27T22:02:27Z
updated_at: 2026-12-27T22:02:27Z
---

A folder under site/content/photos/ that has no entry in site/config/galleries.yaml is ignored silently: a beginner drops in a new folder, builds, and nothing shows up. The build should warn and name the folder (and how to add it).

Found while reviewing the starter configs. The starter galleries.yaml now explains the rule in a comment.
