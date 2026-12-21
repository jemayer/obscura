---
# obscura-c38m
title: 'Language setting: site.yaml language for <html lang> and the feed'
status: completed
type: feature
priority: high
created_at: 2026-12-21T16:43:37Z
updated_at: 2026-12-21T16:56:25Z
---

## Problem

Every page declares English, whatever language the site is written in: both built-in themes write `<html lang="en">`, both feeds write `<language>en</language>`, and `site.yaml` has no field for the language. For a German site this means:

- **Hyphenation:** browsers hyphenate only for the declared language. German text breaks by English rules or not at all, which leaves big gaps in justified text (the Newspaper theme, obscura-uor3, depends on it).
- **Screen readers** read the text with the wrong voice and pronunciation.
- **Browsers** offer to translate the page "from English".
- **Search engines and feed readers** file the site and feed under the wrong language.

## Proposal

- [x] Optional `language` in `site/config/site.yaml`, a BCP 47 tag (`en`, `de`, `de-CH`, …). Default `en`, so existing sites build exactly as before. Validate the format; a malformed value is a config error.
- [x] Available to templates as `site.language`.
- [x] Editorial and Kiezkicker write it into `<html lang="…">` and the feed's `<language>`.
- [x] Shared theme contract (`test/theme-contract.test.ts`): every built-in theme uses `site.language` on every page and in the feed.
- [x] `npm run recover` reads `lang` back into `site.yaml` (and the round trip test covers it), or the gap is documented.
- [x] Docs: configuration reference, theming guide (template variable, rule for themes), example `site.yaml`, changelog.

## Out of scope (possible follow-ups)

- **Theme labels** ("Galleries", "Journal", "Read on") stay English: translating them is a separate feature.
- **Dates:** `datereadable` keeps English month names ("28 March 2026"). Localised dates ("28. März 2026") would change existing sites' output and need their own decision.
- **Per-post language:** a `language` field in a post's or page's front matter for the occasional post in another language.

## Acceptance criteria

- A site without `language` builds byte-for-byte as before (apart from the build timestamp).
- With `language: de`, every page has `<html lang="de">` and the feed `<language>de</language>`, in every built-in theme.
- Tests cover default, a set value and an invalid value.

## Summary of Changes

- `SiteConfig.language` (required, canonical BCP 47 tag). `src/config.ts` parses `language` with `Intl.getCanonicalLocales`: not set or empty → `en`; `de-ch` → `de-CH`; a malformed tag or a non-string is a config error naming the value, with a hint for underscores (`de_DE` → `de-DE`). `DEFAULT_LANGUAGE` is exported.
- Editorial and Kiezkicker write `site.language` into `<html lang>` (`base.html`) and the feed (`feed.xml`).
- `npm run recover` reads `<html lang>` from the homepage into `site.yaml` unless it is `en`; a malformed tag is skipped with a warning.
- Tests: `test/language.test.ts` (6 config, 4 recovery); the theme contract checks every page and the feed of both builds (`en` by default, `de-CH` set) for every built-in theme; the recovery round trip builds with `language: de` and expects it back. 562 tests pass.
- Verified: the example site built with `main` and with this branch differs only in the build timestamp; the feed is identical.
- Docs: content model reference (field and full example), theming guide (template variable, a Language rule, the shared checks), example `site.yaml`, recover docs, getting started, changelog (new Unreleased section).

## Follow-up (review by the maintainer)

- Without `language`, every build prints a notice: `ℹ No language set in site.yaml, falling back to "en" as a default. …` (`BuildResult.notices`, printed by `npm run build` and `npm run dev`; `loadSiteConfigWithNotices` in `src/config.ts`).
- A well-formed tag that names no known language (`xx`, `klingon`, `de-XX`, `und`) stops the build too, not only malformed ones. The check (`src/language.ts`, `checkLanguage`) asks the runtime ICU data via `Intl.DisplayNames`; real but rarer tags (`nds`, `gsw`, `zh-Hant-TW`, `ca-ES-valencia`) pass. Recovery uses the same check and skips such a `lang` with a warning.
- 575 tests pass.
