# Hidden photos: `listed: false` in the sidecar

Ticket: obscura-cgf1. Supersedes the gallery part of
`2026-12-27-unlisted-galleries-design.md` (obscura-1ccc, PR #79).

## Why

#79 made a gallery's `listed: false` keep its photos off tag pages, location
pages and the sitemap. On reflection, the maintainer wants it the other way
round: a gallery's flag should only hide the gallery, and hiding should be
something you do to a single photo. #79 is unreleased, so nothing released is
taken back.

Private galleries are not a goal. A hidden photo is not private either: its
page is public, and anyone with the link can open it.

## What changes

**One rule at both levels:** `listed: false` means the page is built and
reachable by its link, but it is in no list.

**Gallery `listed: false`.** The gallery has no entry on the gallery overview,
and its page is not in the sitemap, but the page is built (new: 0.4.2 built
none). As in 0.4.2, its photos are not among the homepage's recent shots, and
they are on tag and location pages and in the sitemap (#79 had taken them
off). The page has no previous/next gallery (themes take those from the listed
galleries), and photo pages don't link back to it (Newspaper keeps showing
"Photograph" instead of the breadcrumb): a link from every photo would make it
easy to find. The built-in `post-assets` gallery gets a page this way, reachable
only by its URL.

**New: `listed: false` in a photo's sidecar.** The photo is left out of every
list:

- its gallery's grid, cover photo and photo count (and the lightbox sequence
  built from the grid)
- tag pages and location pages, and their overviews and counts; a tag or
  location that only hidden photos have gets no page
- the homepage's recent shots
- previous/next and "photo N of M" on other photo pages
- the sitemap

Its photo page is still built, at the same URL. Shortcodes in posts and
pages, and `hero_image`, work as before. Without the field, or with
`listed: true`, a photo is listed. The name matches the gallery field: at
both levels, `listed: false` means "not shown in any list".

## Approaches

- **A. Sidecar flag `listed: false`** (chosen). The photo keeps its slug,
  links and shortcodes; hiding is a one-line switch.
- B. A folder `<gallery>/unlisted/`: moving a photo changes its slug and
  breaks the posts that embed it.
- C. A reserved tag `unlisted`: a tag that secretly means something else,
  shown as an ordinary tag in the sidecar editor.

## The design

- **One split, early.** After the photos are loaded and processed, each
  gallery's photos are split into the listed ones and the hidden ones.
  `Gallery.photos` holds only the listed photos, so every list that reads it
  (core and themes) leaves hidden photos out without knowing about them. The
  hidden ones go into a new `Gallery.hiddenPhotos`. Photo pages are rendered
  for both. The slug index, image processing, shortcodes, cross-references
  and `hero_image` see all photos.
- **Themes** need no changes for the lists. On a hidden photo's page,
  `gallery.photos` doesn't contain the photo, so position and previous/next
  simply don't appear (Newspaper's "Picture N of M" already works that way).
- **From #79, kept:** tags and locations link only when their page exists
  (`tag_page_slugs`, `location_page_slugs`): a hidden photo's only tag has no
  page. `groupPhotos`. Recovery's following of links from posts, pages, the
  homepage and `hero_image`, which is how hidden photos are found.
- **From #79, reverted:** the listed-galleries filter for tag pages, location
  pages, spelling-collision warnings and the sitemap's photo entries; the
  report text and docs that describe the stricter gallery behaviour.
- **Gallery pages** are rendered for every gallery; the sitemap lists only the
  listed galleries' pages. The gallery overview, recent shots and the
  `galleries` template global keep using the listed galleries.
- **Recovery** restores the flag. Each theme marks a hidden photo's page with
  a hook the theme contract checks; recovery writes `listed: false` into that
  photo's sidecar. The report says that hidden photos linked from nowhere
  can't be recovered. Unlisted galleries' photos are in the sitemap again and
  are recovered in full. For a gallery found only through its photos' URLs,
  recovery fetches its page (`/photography/<slug>/`) and recovers its real
  title, description and layout, with `listed: false`; the "title derived
  from slug" warning stays only for when that page can't be fetched (sites
  built before 0.5.0).
- **Values.** Only the YAML boolean `false` hides a photo or unlists a
  gallery. Any other value (an empty `listed:`, `"false"`, `no`, which
  YAML 1.2 reads as text, a number) is a warning, and the photo
  or gallery stays listed (error policy: bad metadata warns and continues).
  Galleries follow this rule since the review; before, `listed: 0` unlisted
  a gallery without a warning.
- **Generated sidecars** don't get the field; it is documented instead.

## Calls made (maintainer may object)

- A hidden photo's page has no previous/next; its neighbours skip it. An
  unlisted gallery's page has no previous/next gallery (maintainer confirmed).
- An unlisted gallery's page is not in the sitemap; photo pages don't link
  back to it (maintainer confirmed).
- `hero_image` may point to a hidden photo (maintainer confirmed).
- No `noindex` on hidden photo pages, as decided for unlisted galleries.
- The sidecar editor doesn't edit the field in this round.
- If every photo of a gallery is hidden, the gallery page shows an empty
  gallery, the way an empty folder does today.

## Left to the builder

The exact hook for recovery, the shape of the split in `build.ts`, and test
fixtures.

## Docs

Content model (the sidecar field; gallery `listed: false` described as in
0.4.2), theming (`Gallery.photos` is the shown photos, `hiddenPhotos`, the
recovery hook), CLI (recovery), the starter `galleries.yaml` comment, and the
0.5.0 changelog.
