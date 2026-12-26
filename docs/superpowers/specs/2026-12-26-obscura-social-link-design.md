# Social link platform `obscura` — design

Ticket: obscura-q32t · Approved by the maintainer on 2026-12-26

## Why

The example site should link to the project homepage https://obscura.md in its
footer, next to GitHub, with the Obscura mark from the homepage's footer as
the icon. Social links accept a fixed list of platforms, so this needs a new
one. For users it is an optional "made with Obscura" credit.

## What

- New platform `obscura` (type `SocialPlatform`, `VALID_SOCIAL_PLATFORMS`).
- Icon in `partials/social-icons.html` of editorial, kiezkicker, newspaper:
  `<svg class="social-links__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5 3 21h18z" fill="currentColor" opacity=".6"/><circle cx="12" cy="5" r="2.8" fill="currentColor"/></svg>`
- The triangle is at 60% opacity, not 35% as on obscura.md: at 16 px next to
  solid icons, 35% almost disappeared (editorial dark, kiezkicker light).
  Maintainer decision.
- **`rel`:** links of platform `obscura` get `rel="noopener"`; every other
  platform keeps `rel="me noopener"` (Mastodon verification needs `me`; the
  obscura link is a credit, not the owner's profile). Maintainer decision.
- `npm run recover` maps `obscura.md` hosts to `obscura`.
- Docs: `docs/content-model.md` social links section lists `obscura` (and the
  missing `glass`); the comment in the example `site.yaml` lists it.
- Example site: `- platform: obscura` / `url: https://obscura.md` after GitHub.

## Approaches

One sensible way: a platform like the others. A generic `website` platform was
rejected: the Obscura mark would be the wrong icon for users' own homepages.

## Non-goals

No change to other platforms' markup, no generic link type, no new config
fields.
