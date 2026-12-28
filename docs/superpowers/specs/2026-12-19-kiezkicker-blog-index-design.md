# Kiezkicker: blog overview as a contents page, quieter section headings

Status: implemented (#27), 2026-12-19. Ticket: see the commit.

## Why

The Kiezkicker blog overview is a plain list (date, title, summary, tags)
and reads as boring and hard to scan. Section headings (h2/h3) in posts
and pages use the same Anton capitals as the page title, so they have
no character of their own and compete with the h1.

## Goals

- The blog overview looks like the contents page of a fanzine issue
  (mock A, chosen by the maintainer).
- h2 and h3 in posts and pages get a distinct look that is clearly
  quieter than the h1 (headings option 1, chosen by the maintainer).
- Works from 320px up, in light and Flutlicht (dark), AA contrast.

## Non-goals

- No pagination, no new front-matter fields, no change to the post page
  layout beyond the headings.
- The Editorial theme's look does not change.

## Approaches considered

- **A, contents page** (chosen): the newest post as a lead story, the
  rest as a numbered table of contents.
- **B, pin board**: every post as an index card with its photo. More
  visual, but posts without photos leave holes in the grid.
- A+B mix: not wanted.

## Design

### Blog overview (`themes/kiezkicker/templates/blog-index.html`)

1. **Lead story:** the newest post.
   - Its photo is pasted on with tape and slightly rotated.
   - Beside it are a red label-maker "Latest" label and the date in
     typewriter type, then a large Anton title, the summary, the tag
     stickers and "Read on →".
   - Two columns from 48em; stacked on phones, photo first.
2. **Contents list:** every other post, under an "In this issue" label
   and a heavy ink rule.
   - Each row has a large red Anton number, then the title (Anton
     capitals), the summary, and a meta line with the date and the tag
     stickers.
   - Rows are separated by dashed cut lines.
   - Numbers count from the oldest post (1) up, so a post keeps its
     number when new posts arrive. They are decorative
     (`aria-hidden`), and the list stays an `<ol>`.
3. **Title links:** a red underline grows on hover and focus.
4. **Edge cases:**
   - One post: only the lead story, no contents heading.
   - No posts: as today (title only).
   - A lead post without photos: the text spans the full width, with
     no empty photo frame.

**Photo for a post (core change):** the blog index render context gets
each post's first referenced photo, the same one already used as the
og:image in `renderBlogPost` (`src/rendering.ts`). Shape: a `post_photos`
map from post slug to Photo, or null. A missing photo is fine, not an
error. Editorial ignores the new context key. The lead photo uses the
best variant around 800px with width/height attributes, like `thumb.html`.

### Section headings (`.post-body`, `.page-body`)

- **h2:** a label-maker tape strip in ink with paper text.
  - Typewriter body font, bold, uppercase, letter-spacing about 0.18em,
    about 1.05rem.
  - Notched ends (clip-path), rotated -1deg, `display: inline-block`,
    `max-width: 100%`, wraps on phones.
- **h3:** Special Elite typewriter at about 1.2rem, normal case, with a
  red-text "▸" before it.
- **h4–h6:** unchanged.

## Left to the builder

Exact spacing, sizes per breakpoint, dark-mode colour checks (tokens
only), tests in the existing static-CSS and cheerio style, and docs
(theming.md, CHANGELOG).
