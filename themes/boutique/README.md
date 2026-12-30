# Boutique

A poster: very large, narrow type, calm bands in white, grey and black, and photos that are never cropped.

```yaml
theme: boutique
```

## What it looks like

- **Homepage:** the site title, subtitle and a button beside the hero photo on black. The [homepage text](../../docs/content-model.md#homepage-text) stands there too if it is short (up to about 320 characters, without photos); a longer one gets a band of its own, with its first paragraph set large. Then the galleries, the newest photos and the latest posts.
- **Bands:** the page is stacked from full-width areas in white, light grey and black. No lines or boxes around the content.
- **One accent colour,** a film-box yellow: the footer, the button on the homepage, the current page in the menu, the chosen layout, the numbers of photos, and links under the mouse pointer. Underlined text (`<u>`) looks like it was marked with a highlighter.
- **Galleries, as a grid:** photos stand in rows of equal height, whatever their shape. **As masonry:** columns of equal width, two on phones. Title and place stand below each photo. Visitors can switch between the two; the choice is kept.
- **Photo page:** the photo on black, below it title, caption and data.
- **Lightbox:** [PhotoSwipe](https://photoswipe.com/), black in both modes, with the fields from `lightbox_display_fields` as caption.
- **Blog:** the newest post large with its first photo, the older ones below.
- **Tags and locations:** a wall of large words, each with its number of photos.
- **Phones and tablets** (below 60em): the menu opens as a black page with large links.
- **Dark mode:** follows the system setting; the button in the header overrides it, and the choice is kept.

The font, Archivo, ships with the theme (licence in `assets/fonts/`), so the theme makes no third-party requests.

## Tweaking it

Colours, type and spacing are custom properties at the top of `assets/css/style.css`. The ones worth knowing:

```css
:root {
  --color-bg: #fff;
  --color-bg-subtle: #f1f1f1; /* the grey band */
  --bq-band: #000;            /* the black band: hero, photo page, 404 */
  --bq-signal: #ffd60a;       /* the accent; text on it is black, so keep it light */
  --bq-display-width: 62%;    /* headlines: 62% (narrowest) to 125% */
  --bq-display-weight: 900;   /* headlines: 100 to 900 */
  --bq-row: clamp(13rem, 24vw, 21rem); /* height a grid row aims for */
}
```

Dark mode sets the colours again, inside `@media (prefers-color-scheme: dark)` and for the button's choice.

To change the theme, copy it to `site/themes/boutique/`: see [Customising a Built-in Theme](../../docs/theming.md#customising-a-built-in-theme).
