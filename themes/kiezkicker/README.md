# Kiezkicker

A 90s fanzine from the Kiez: photocopied paper, tape, label-maker strips and a typewriter. English with German accents.

```yaml
theme: kiezkicker
```

![The Kiezkicker homepage: a zine cover with a ransom-note title, a big masthead and the hero photo with a NEU! sticker](../../docs/assets/kiezkicker-01.jpg)

## What it looks like

- **One magazine sheet:** on wide screens (from about 1170px) the whole page is a 1100px magazine lying on a desk, with a shadow; galleries keep at most three columns. On narrower screens and phones the sheet simply fills the window, without shadow.
- **Ransom-note title** in the header, cut out letter by letter. The header shows the title alone, without the subtitle; the homepage shows the subtitle under the masthead, and the browser tab title carries it. On phones the menu opens as a ransom note on frosted paper (the page shows through, blurred): every link is a word cut out of a magazine, the current page in red, and the ✕ to close it is one more cut-out under the links. The ⚽ for Flutlicht sits right of the burger, so it is one tap away.
- **Homepage as a zine cover:** the title as a big masthead, the issue ("12/26 · Ausgabe Dezember 2026" from the build month; below 40em, where it wraps under the title, just "Ausgabe Dezember 2026"), the subtitle and "gegen Spende · DM 2,–" under the rule, the hero photo with cut-out headlines and a "NEU!" sticker, and a contents teaser listing the first three galleries. The intro and recent shots follow. Phones get their own version, see below.
- **Thumbnails pasted in** by hand, captioned in label-maker tape (title, place and year). Every print is held by strips of clear tape or by two staples, set a little differently each time: seven versions. These and five tilts take turns by position, so nothing lines up in a column and a gallery still looks the same on every visit. The big photo on the detail page and in the lightbox is taped up too.
- **Lightbox on the desk:** the photo lies on the desk the magazine lies on, light by day and dark in Flutlicht. The caption is a strip of typed paper with the header's double rule: title, then place, camera, date, photographer and licence as one typed line. It never covers the photo and always stays on one line. If the data doesn't fit, it leaves out the camera first, then the date, the photographer, the licence and the place; the photo page has them all. Only a title that is too long by itself ends in dots.
- **Photos in posts and pages as taped prints:** photo shortcodes and plain Markdown images get a thin bright print edge, in Flutlicht too, with a soft shadow and two strips of torn tape across the top corners, the caption typed beneath. Upright photos become narrower prints, capped in height so they fit the screen. Inside the edge lies a frosted sheet (the page behind it blurred, tinted with the mode's paper): transparent parts of a picture show that sheet, so they never turn into a bright block in Flutlicht.
- **Gallery index as a table of contents** ("Inhalt") with leader dots. Below 40em each gallery gets a row of its own, with its cover above the line as wide as the column (on a phone held sideways, no taller than 70% of the screen, centred).
- **Photo page:** the metadata typed on an index card ("Karteikarte · Foto") with a date stamp; tags are die-cut stickers stuck onto the card. From 70em the card sits beside the title and caption, and takes a little more than half the width; on narrower screens, such as a tablet in portrait, it sits below them. The posts that show the photo are listed under the caption or, on narrower screens, under the card. At the end, as wide as the photo, typed links lead back to the gallery and to the previous and next photo; on phones, previous and next are two cut-out arrows like the ✕ of the menu, and a gallery title of more than two lines ends in dots.
- **Blog as the contents page of an issue:** the newest post is the lead story, with the first photo embedded in it pasted on with tape; the older posts follow as a numbered contents list ("In this issue"), counted from the oldest post so every post keeps its number. Section headings in posts and pages are quieter than the title: h2 is a strip of label-maker tape, h3 a typewritten line with a red arrow. A post ends with a link to all posts.
- **On phones** (below 48em) the zine gets quieter: photo grids become two-column contact sheets edge to edge, edged like 35mm film (sprocket holes, edge print and a number on every frame), the cover photo runs full width with a centred typed caption, the title above place and year (without the "NEU!" sticker and the cover price), and the photo page shows the photo and a plain list of its data. In the lightbox the caption is just the photo's title and a short link to its photo page, which has all the data (on wider screens `lightbox_display_fields` decides as before).
- **Homepage on phones:** the title as wide as the column (long ones wrap), the cover photo, then the homepage text before the galleries, so it isn't lost below a long list. All galleries follow, not only three: taped prints in a zigzag, each with the gallery's first photo, its title on a cut-out strip, its number and the photo count. The text is moved in the CSS only: screen readers and the Tab key reach the galleries first.
- **Tag and location indexes as sticker walls**, sized by photo count; the 404 page says "ABSEITS!".
- **Flutlicht** (floodlight) dark mode, switched with the ⚽ button or following the system setting.

If the system asks for reduced motion, the menu, the marker and everything else change at once.

Photos are never filtered, recoloured or transformed: the zine look stays around them. Fonts ship with the theme (Anton, Courier Prime, Special Elite, Stardos Stencil; licences in `assets/fonts/`), so the theme makes no third-party requests.

## Tweaking it

The general properties (`--font-*`, `--color-*`, `--space-*`) work as in Editorial. Kiezkicker's own look comes from its `--kk-*` tokens at the top of `assets/css/style.css`. The ones worth knowing:

```css
:root {
  --kk-paper: #f6f3ed;      /* the page */
  --kk-ink: #3f3125;        /* text, brown ink */
  --kk-brown: #604734;      /* links and rules */
  --kk-red: #e2001a;        /* club red: stickers, the current page */
  --kk-tape: rgba(255, 253, 240, 0.78);  /* tape over thumbnails and prints */
  --kk-desk: #d9d3c7;       /* the desk: around the magazine (wide screens) and in the lightbox */
  --kk-contact: #16110d;    /* the contact sheet strip (phones) */
  --kk-edge-print: #e3a43c; /* the edge print on the film (phones) */
}
```

Flutlicht sets the tokens again, inside `@media (prefers-color-scheme: dark)` and for the ⚽ button's choice. The fonts are set in `--font-display` (Anton), `--font-body` (Courier Prime) and `--font-mono` (Special Elite); `assets/css/fonts.css` loads them from `assets/fonts/`.

To change the theme, copy it to `site/themes/kiezkicker/`: see [Customising a Built-in Theme](../../docs/theming.md#customising-a-built-in-theme). The guide also lists the templates, variables and filters.

## Tests

- `tests/kiezkicker.test.ts`: the site frame, the homepage cover, galleries, the photo page, blog, pages, sticker walls and 404, and the phone layout (contact sheets, the homepage's order and taped galleries, the ransom-note menu, the calmer masthead), reduced motion.
- `tests/lightbox.test.ts`: the lightbox caption, full on wide screens, title and link on phones, on one line of typed paper and never over the photo.
- `tests/masonry.test.ts`: the masonry layout script that places the pasted-in thumbnails, that it follows a new column count when the screen is resized or turned, and that the cards stay in place while photos load.
- The checks every theme must pass (all templates present, the build succeeds, no third-party requests, the recovery hooks and more) are shared and live in the core: `test/theme-contract.test.ts` and `test/recover/roundtrip.test.ts`.

See [ADR-020](../../docs/adr/ADR-020-self-contained-themes.md) for how theme tests are organised.
