# Newspaper

A classical broadsheet set in type: warm newsprint, press ink, heavy serif headlines, thick-and-thin double rules, a press-red accent and small monospace labels against serif text. Its dark mode is the paper's **Late Edition**.

```yaml
# site/config/site.yaml
theme: newspaper
```

There are no other settings. The theme reads the site language (`language` in `site.yaml`) to hyphenate headlines and justified text: set it if your site isn't in English.

![The Newspaper front page: a masthead over a dateline between double rules, the hero photo as the lead story with headline and standfirst, and the galleries in a side column](../../docs/assets/newspaper-01.jpg)

## Page by page

- **Every page:** a slim bar with the site title, the navigation and the edition button, a double rule beneath. Inner pages get a section line: where you are on the left, facts on the right (photo counts, years, reading time). A centred footer like a newspaper's imprint: credit, copyright and the site licence (`license` in `site.yaml`; Creative Commons licences link to their text), then the generator line, then the social links as a last row of icons, each a large tap target.
- **Front page:** the site title as masthead with the subtitle as its tagline underneath, a dateline with the issue number (`No. MM/YYYY`), the build date and the edition. The hero photo leads, headed by its title or else its place, with its caption as standfirst. Under it "From the Journal" shows the newest post; beside both, "In this edition" lists the galleries. Then the latest pictures, each with its caption, and the homepage text (`index.md`) as a note from the editor.
- **Galleries:** an article per gallery with a cover, its description and the number of photos, in as many columns as fit.
- **A gallery:** the picture page. Under the headline the gallery's text: its `index.md` if it has one, otherwise the description from `galleries.yaml`, never both. Section line with page number ("Page 2"), photo count and years. Then the photos as **picture spreads** (below), the photographers once at the end, and links to the previous and next gallery: "Continued on page 3".
- **A photo:** the whole photo, never cropped, then the headline, the description, and the **picture desk**: the photo's data in a table with an ink header. Under a double rule, links lead back to the gallery and to the pictures before and after it, by number: "Picture 6 →", on phones just "6 →". There, a gallery title of more than two lines ends in dots.
- **Lightbox:** the caption has the same height for every photo: one line, on phones (below 48em) two, the title with the link above the data. If the data doesn't fit, the camera goes first, then the date, the photographer, the licence and the place; the photo page has them all. Phones never show the camera.
- **The Journal:** the newest post as lead story with its first photo, a drop cap and the reading time; older posts in aligned columns.
- **A post:** headline, dateline, one hyphenated column of text with a drop cap, the facts (date, reading time, tags) in a side column. A quote at the very start of a post is set as an epigraph, later quotes as pull quotes. Photos show whole, wider than the text on large screens and never taller than 80% of the screen. Under the text, a link leads to all posts in the Journal.
- **Simple pages (About, Contact):** one reading column like a post: the first paragraph as a large italic lead, the rest hyphenated and justified, a quote at the very start as epigraph, later quotes as pull quotes.
- **Tags and places:** an alphabetical index with leader dots and counts, umlauts and accents sorted with their base letter; each tag and place page shows its photos as picture spreads. Names come lower case from the core and are shown with a capital at the start of every word ("Sankt Peter-Ording").
- **404:** a correction notice.

## Picture spreads

Galleries, tags and places print their photos in blocks of six, each block a large row and a small one:

- A photo is upright when it's taller than wide (square counts as wide).
- If at least two of a block's first three photos are upright, the rows split 3 + 3, otherwise 2 + 4.
- The last block may be short: 1–3 photos form one row, 4–5 split 2 + the rest.
- In each row the photos share one height and stay whole. No photo gets taller than about 85% of the screen.
- Numbers run through the whole gallery. A captions block follows each spread, and from the second spread on each has a heading: "Pictures 7–12".
- The gallery `layout` setting (grid or masonry) doesn't apply: spreads replace both.
- On phones the large row stacks and the small row becomes squares, two by two.

## Captions

The same rule everywhere a photo's caption appears:

- Title, then place and date: "Harbour. Montreal, 24 August 2024."
- Without a title: place and date. With only one of them: that one.
- With none of it: "Untitled."

On a photo's page, a photo without a title is headed by its place and date.

## Widths

The layout holds at every width, not only "desktop" and "phone". The width ranges are in `em`, so browser zoom moves them too: below 30em (phones), 30–48em, 48–64em and from 64em. Teaser columns, caption columns and indexes take as many columns as fit, and the spreads and the front page's side column react to their own width (container queries). The navigation is a menu button below 64em.

## Tweaking

The colours and fonts are custom properties at the top of `assets/css/style.css`. Override them in a custom theme (see the [theming guide](../../docs/theming.md)):

| Property | Light edition | Late Edition |
|---|---|---|
| `--np-paper` | `#f4f1e8` | `#17140f` |
| `--np-paper-2` (boxes) | `#fbf9f2` | `#201c16` |
| `--np-ink` | `#1c1710` | `#ece4d4` |
| `--np-dim` (secondary text) | `#6f6558` | `#a69b89` |
| `--np-rule` (hairlines) | `#d9d2c0` | `#3a332a` |
| `--np-red` (labels, numbers) | `#a51e22` | `#e2574d` |
| `--np-standfirst` | `#3b342a` | `#cfc5b2` |

Also `--np-serif`, `--np-mono` (font stacks) and `--np-max` (page width, `78em`). The theme's tests check that every text colour reaches the WCAG AA contrast ratio on both papers.

## Fonts

Fraunces (headlines and text) and JetBrains Mono (labels), both under the SIL Open Font License, ship with the theme, subset to Latin: the theme makes no third-party requests. Details in [`assets/fonts/README.md`](assets/fonts/README.md).

## Tests

`tests/newspaper.test.ts` builds the test site with generated photos of chosen sizes and checks the logic: the spread rule, numbering, captions, the lightbox caption with the licence, headlines, reading time, page numbers and neighbours, the front page without photos or posts, the indexes, the editions and the colour contrast. The shared theme contract in `test/theme-contract.test.ts` and the recovery round trip run against this theme too.
