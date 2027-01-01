# Boutique

A poster: very large, narrow type, calm bands in white, grey and black, and photos that are never cropped, except in the blog overview.

```yaml
theme: boutique
```

![The Boutique homepage: a landscape photo and an upright one side by side across the whole width, uncropped, and below them on black the site title in heavy, narrow type and a yellow button](../../docs/assets/boutique-01.jpg)

## What it looks like

- **Homepage:** opens with one or two photos on black, as wide as the window and never cropped, with the site title, subtitle and a button below. [`hero_image`](../../docs/configuration.md#hero-image) names them: a landscape photo with an upright one beside it works best, a single one stands alone. Without the setting, Obscura picks both. On phones, the second photo stands beside the title. The [homepage text](../../docs/content-model.md#homepage-text) follows in a band of its own, with the first paragraph in the type of the headlines and the rest beside it; a single paragraph uses the full width. Then the galleries, the newest photos and the latest posts.
- **Bands:** the page is stacked from full-width areas in white, light grey and black. No lines or boxes around the content.
- **One accent colour,** a film-box yellow: buttons, the current page in the phone menu, the 404 page, and what is marked in a text: quotes line by line, as if with a highlighter, and underlined text (`<u>`) with a thick line under the words.
- **Galleries:** photos stand in rows of equal height, whatever their shape. With a mouse, title and place appear on the photo under the pointer, also in posts and pages; on touch screens they stand below it. This is the only layout, so the settings `gallery_default_layout` and `layout` don't apply.
- **Buttons and tags:** buttons are yellow blocks in the type of the headlines, at most one per section; under the mouse they turn black or white. On the photo page, tags are small grey blocks; in blog posts they stand beside the date.
- **Photo page:** the photo on black, below it title, caption and data. Beside the button back to the gallery, links in the type of the headlines lead to the previous and next photo; on phones they are arrows, so they always stand beside the button, and a gallery title of more than two lines ends in dots.
- **Lightbox:** [PhotoSwipe](https://photoswipe.com/), black in both modes. Below the photo stand the title, the caption and the fields from `lightbox_display_fields` in two lists: photographer, date, location and license; camera, lens and settings. Captions of more than six lines are cut there; the photo page has the whole text. Small windows get a short version without caption, camera, lens and settings; on phones held sideways, the text stands to the right of the photo. Tags stand only on the photo page, even if `lightbox_display_fields` lists them.
- **Blog:** the newest post large with its first photo, the older ones below. Their photos fill tiles of the same shape (3:2), cropped and slightly enlarged, so that the row looks even; the photo of the newest post keeps its shape.
- **Posts and pages:** a text column of 52rem in larger type, on wide windows 22px. Photos are at most 85% of the window high; narrower ones stand in the middle. The [source of a quote](../../docs/content-model.md#markdown) (a dash and a name after the closing quotation mark) stands on a small label below it. Quotes above a gallery stay plain text.
- **Tags and locations:** a wall of large words, each with its number of photos.
- **Phones and tablets** (below 60em): the menu opens as a black page with large links.
- **Footer:** title and copyright line with the social icons below, beside the menu and the line about Obscura.
- **Dark mode:** follows the system setting; the button in the header overrides it, and the choice is kept. The new mode floods the page from the button; it changes at once with reduced motion or in browsers without view transitions.

The font, Archivo, ships with the theme (licence in `assets/fonts/`), so the theme makes no third-party requests.

## Tweaking it

Colours, type and spacing are custom properties at the top of `assets/css/style.css`. The ones worth knowing:

```css
:root {
  --color-bg: #fff;
  --color-bg-subtle: #f1f1f1; /* the grey band */
  --bq-band: #000;            /* the black band: hero, photo page, footer */
  --bq-signal: #ffd60a;       /* the accent; text on it is black, so keep it light */
  --bq-display-width: 62%;    /* headlines: 62% (narrowest) to 125% */
  --bq-display-weight: 900;   /* headlines: 100 to 900 */
  --bq-row: clamp(13rem, 24vw, 21rem); /* height a grid row aims for */
  --article-width: 52rem;     /* text column of posts and pages */
}
```

Dark mode sets the colours again, inside `@media (prefers-color-scheme: dark)` and for the button's choice.

To change the theme, copy it to `site/themes/boutique/`: see [Customising a Built-in Theme](../../docs/theming.md#customising-a-built-in-theme).

## Tests

- `tests/boutique.test.ts`: the opening with one and two photos, the homepage text, galleries without a layout setting, titles and places on the photo with a mouse and below it on touch screens, photos in posts and pages, the dark mode button, buttons and menu, quotes and underlined text, post tags, the blog list, the footer, uncropped photos, the colour contrast and the focus ring.
- `tests/lightbox.test.ts`: the text of the lightbox, what a screen reader says for the next photo, where the text stands in which window, and that the photo leaves room for it.

The shared checks in `test/theme-contract.test.ts` and the recovery round trip run against this theme too.
