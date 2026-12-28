# Unlisted galleries stay out of tag pages, location pages and the sitemap

Ticket: obscura-1ccc. Short design (small change).

Status: implemented (#79), then superseded by
[hidden photos](2026-12-28-hidden-photos-design.md) (#83): photos of an
unlisted gallery are on tag and location pages and in the sitemap again.

## Intent

`listed: false` means "only reachable by a direct link or from a post or page" (maintainer decision, 2026-10-07). Today a photo in an unlisted gallery still shows up on its tag and location pages, on both overview pages and in `sitemap.xml`. When someone hides a gallery, its photos must not turn up in those overviews. When the gallery is listed again, they come back with the next build.

Unlisted is not private: the photo pages are still built and public. The docs say so.

## Goals

- Photos of unlisted galleries appear on no tag page, location page, tag overview or location overview, and none of their pages are in `sitemap.xml`.
- Their photo pages are still built (posts, pages and shortcodes link to them).
- On such a photo page, a tag or location that has no page (because it occurs only on unlisted photos) is shown without a link: a muted tag badge, an unlinked location, styled to fit each theme.
- A photo tagged `[Berlin, berlin]` is listed once on the tag page, not twice.
- The warnings about spellings that share a URL look only at listed photos, since only listed photos get pages (a tag used only privately can't end up in a warning about a public one).
- `src/tags.ts` and `src/locations.ts` share one grouping helper and one date sort, which the homepage's recent shots use too.
- `npm run recover` still reads tags and the location from photo pages, linked or not.

## Non-goals

- No `noindex` on unlisted photo pages. The most common unlisted gallery is `post-assets`, whose photos are meant to be found (maintainer decision, 2026-12-27).
- No change to lowercase tag and location names (maintainer decision, 2026-12-11).
- No new index types (camera, date, …).
- `.ref.yaml` cross-gallery references (obscura-rzru) aren't built yet. A note on that ticket: a photo referenced into a listed gallery counts as listed.

## Approaches

1. **Filter in the core (chosen).** `build.ts` passes only listed galleries to the tag and location page builders, and the sitemap gets only listed galleries. Custom themes get the fix without changing their templates; only the muted badges need template changes.
2. **Filter in the templates.** Every theme's sitemap, tag and location templates check `gallery.listed`. Custom themes copied from a built-in theme would keep the leak until they update, and every theme would repeat the rule.

The core already applies the rule for the homepage, gallery pages and the automatic hero photo, so approach 1 also makes the code consistent.

## The design

- **Grouping** (new shared helper, e.g. in `src/photo-groups.ts`): `groupPhotos(galleries, keysOf, slugify)` groups photos by slug, takes each key at most once per photo, keeps the first spelling seen in lowercase, and sorts each group with a shared `byDateDesc` (metadata date, then EXIF date, then 1970). `buildTagPages` and `buildLocationPages` keep their signatures and types (`TagPage`, `LocationPage`) and become thin wrappers. `renderHomepage` uses `byDateDesc`.
- **Listed only:** in `build.ts`, `buildTagPages`, `buildLocationPages` and the slug collision warnings get the listed galleries. `renderSitemap` passes only listed galleries to the template.
- **Unchanged:** a `hero_image` configured to a photo in an unlisted gallery still works (an explicit reference, like a shortcode in a post). Automatic selection already uses listed photos only. The feed lists posts only. Gallery lightboxes only exist on listed gallery pages, where every tag has a page.
- **Templates:** a new global `location_page_slugs`, next to the existing `tag_page_slugs`. In each theme's `photo.html`, a tag links only when `(tag | slugifytag) in tag_page_slugs`, otherwise it renders as `<span class="tag tag--no-page">`. The location links only when `(location | slugifylocation) in location_page_slugs`, otherwise it renders as plain text in the same value span. This is the pattern Newspaper already uses for post tags.
- **Styles** (muted, at least 4.5:1 contrast, no hover, normal cursor):
  - Editorial: grey tag text instead of the link colour.
  - Newspaper: the tag box in grey.
  - Kiezkicker: a sticker that isn't stuck on, paper-coloured with a grey outline instead of a red or brown fill.
  - An unlinked location: normal value text, without the link styling.
- **Recovery:** `parse-photo.ts` reads tags from `.tag` (links and spans) and the location from the link or, if there is none, the value text.

## Tests

- A build with an unlisted gallery whose photo has a tag and a location that only it uses, and a tag it shares with a listed photo:
  - The photo is absent from the tag and location pages and both overviews.
  - Its photo page exists and isn't in `sitemap.xml`.
  - The private tag and location have no page and render unlinked on the photo page.
  - The shared tag links.
  - Setting the gallery to listed brings everything back.
- `[Berlin, berlin]` on one photo lists it once.
- A collision warning isn't raised for spellings that only unlisted photos use.
- Theme tests: the unlinked tag class and its muted style in all three themes.
- Recovery: tags and the location come back from a photo page with unlinked ones.

## Docs

- `docs/content-model.md`: what `listed: false` does, and that unlisted isn't private.
- `docs/theming.md`: `location_page_slugs`, and the link-only-when-the-page-exists pattern for photo tags and locations.
- The changelog (at release time) gets an upgrade note: unlisted photos leave the tag pages, location pages and sitemap. Custom themes based on an older `photo.html` keep working, but link private-only tags and locations to pages that don't exist until they adopt the pattern.

## Left to the builder

The exact grey values per theme (within the contrast rule), the helper's file name, and how the tests build the fixture.
