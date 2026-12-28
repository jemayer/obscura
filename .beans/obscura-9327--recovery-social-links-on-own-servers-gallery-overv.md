---
# obscura-9327
title: 'Recovery: social links on own servers, gallery overview text, output like build'
status: completed
type: bug
priority: normal
created_at: 2026-12-28T00:42:01Z
updated_at: 2026-12-28T00:46:11Z
---

Found recovering https://coma.photography (2026-12-28).

1. Social links whose platform runs on its own server (Bluesky on mu.social, Mastodon on norden.social, Pixelfed on streetphotography.social) are dropped without a warning: recovery recognises a platform only by a few domains. Every theme writes the platform into the link's aria-label.
2. The gallery overview's own text (site/content/photos/index.md, e.g. a quote) isn't recovered at all. Editorial and Kiezkicker mark it with gallery-index-content; Newspaper doesn't mark it.
3. The command's output doesn't follow the build output convention (CONTRIBUTING, Build Output): no symbols or layout, '1 warnings'.

- [x] Platform from the link's aria-label, the domain as fallback for older builds; a link that can't be placed is a report warning
- [x] Recover the gallery overview text into site/content/photos/index.md; Newspaper marks it with gallery-index-content; the theme contract checks the hook
- [x] Recovery output through Message and MessageLayout (status, warning, error, summary), correct plural
- [x] Tests; docs (cli.md recovery section)

## Summary of Changes

- Social links: the platform comes from the link's `aria-label`, which every theme writes, with the domain as the fallback for older builds. Bluesky, Mastodon and Pixelfed links on their own servers are recovered; a link whose platform can't be told is a report warning instead of vanishing. New `isSocialPlatform` in `src/config.ts`.
- Gallery overview text: `parseGalleryOverviewContent` reads `.gallery-index-content` from /photography/ and recovery writes it to `site/content/photos/index.md`. Newspaper now marks its overview text with `gallery-index-content`; the theme contract checks the hook in every theme. Checked against coma.photography: the Jarmusch quote comes back unchanged.
- Output: `src/recover/output.ts` builds the messages (status lines, the report as a warning when there are warnings, the summary line, the "site/ already exists" error, singular and plural); `recover.ts` prints them through `MessageLayout` like a build. Failures go through `failureMessage`.
- `failureMessage` names a cause's code when it has no message (fetch: `Caused by: ECONNREFUSED`) and leaves out a cause with neither.
- Docs: cli.md recovery section, CONTRIBUTING Build Output lists `npm run recover`.
