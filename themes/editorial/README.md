# Editorial

Obscura's default theme: light background, strong typography, the photos first. Inspired by Foam magazine and LensCulture.

```yaml
theme: editorial
```

![The Editorial homepage: a light header with the title and menu, and the hero photo across the full width with the site title and subtitle set over it](../../docs/assets/editorial-01.jpg)

## What it looks like

- **Homepage:** the hero photo across the full width with the site title and subtitle set over it, then the intro and the most recent shots.
- **Header:** the site title and subtitle, the menu, and a button for dark mode. On phones (below 48em) the menu folds into a burger.
- **Galleries:** a grid or a masonry layout, per gallery (`layout` in `galleries.yaml`) or for the whole site (`gallery_default_layout`). Visitors can switch between them; the choice is kept. Title and text stand above the photos in a centred column, at the same place on the overview and in every gallery. From 48em the text is slightly larger, justified and hyphenated in the site's `language`; on phones it is left-aligned.
- **Lightbox:** [PhotoSwipe](https://photoswipe.com/), with the fields from `lightbox_display_fields` as caption. It has the same height for every photo: one line, on phones (below 48em) two, the title with the link above the data. If the data doesn't fit, the camera goes first, then the date, the photographer, the licence and the place; the photo page has them all. Phones never show the camera.
- **Photo page:** the photo with its metadata (`photo_display_fields`), tags and location. From 64em the metadata sits beside the title and caption; on narrower screens, such as a tablet in portrait, it sits below them. Upright and square photos always fit into the window as a whole, and from 64em the text stands beside them. At the end, links lead back to the gallery and to the previous and next photo; on phones, a gallery title of more than two lines ends in dots there.
- **Blog, pages, tags and locations** in the same quiet typography. A post's tags link to their page if photos have them too.
- **Dark mode:** follows the system setting; the button in the header overrides it, and the choice is kept.

`<u>…</u>` in a text looks like a text marker: yellow, in dark mode orange with dark text.

Links in texts are underlined, keyboard focus is visible, and the animations stop if the system asks for reduced motion.

The fonts are system fonts, so the theme makes no third-party requests.

## Tweaking it

All colours, typography and spacing are CSS custom properties in `assets/css/style.css`. The ones worth knowing:

```css
:root {
  /* Typography */
  --font-display: 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif;
  --font-body: 'Helvetica Neue', Helvetica, -apple-system, BlinkMacSystemFont, sans-serif;
  --font-size-base: 1rem;

  /* Colours */
  --color-bg: #f8f7f4;
  --color-text: #1c1b19;
  --color-text-secondary: #504c45;
  --color-text-tertiary: #6b665c;
  --color-accent: #1c1b19;
  --color-highlight: #ad4b2f;
  --color-marker: rgba(255, 240, 50, 0.38);
  --color-border: #ddd9d1;

  /* Spacing */
  --space-sm: 0.5rem;
  --space-md: 1rem;
  --space-lg: 1.5rem;
  --space-xl: 2.5rem;

  /* Layout */
  --content-width: 72rem;
  --content-narrow: 42rem;
  --content-intro: 51.25rem;
}
```

Dark mode sets the colour properties again, inside `@media (prefers-color-scheme: dark)` and for the button's choice.

To change the theme, copy it to `site/themes/editorial/`: see [Customising a Built-in Theme](../../docs/theming.md#customising-a-built-in-theme). The guide also lists the templates, variables and filters.

## Tests

- `tests/editorial.test.ts`: checks that hold for Editorial alone: the lightbox caption with the licence, the subtitle in the header and over the hero photo, the blog index without photos, the photo page (metadata below the text up to 64em, text beside upright photos), readable colours in light and dark mode, tags on posts, clicks with a modifier key, the layout buttons without storage, and masonry cards that have their final size before the photos load.
- The checks every theme must pass (all templates present, the build succeeds, no third-party requests, the recovery hooks and more) are shared and live in the core: `test/theme-contract.test.ts` and `test/recover/roundtrip.test.ts`.
- Much of the core's own test suite builds with Editorial, as the default theme.

See [ADR-020](../../docs/adr/ADR-020-self-contained-themes.md) for how theme tests are organised.
