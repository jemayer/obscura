---
# obscura-v6x6
title: 'Kiezkicker homepage: content jumps down when the hero photo loads'
status: todo
type: bug
created_at: 2026-12-29T00:40:04Z
updated_at: 2026-12-29T00:40:04Z
---

From an external review:

> Kiezkicker's homepage still moves once on slow connections. No space is reserved for the big hero photo, so everything below it slides down about 700 pixels on a desktop when it loads. It did that before 0.6.1 too, and the same fix as in Editorial (width and height on the image) should solve it.

## Checked in the code (not measured in a browser yet)

- **The cause is there.** The hero `<img>` in `themes/kiezkicker/templates/homepage.html` has no `width` and `height`, and `.kk-cover .hero__image` in `style.css` is `position: static; width: 100%; height: auto; max-height: 80vh`. Nothing gives it a height before the photo's size is known.
- **700px is plausible:** `max-height: 80vh` is 720px in a window 900px high.
- **The fix looks right:** with `width` and `height`, the browser can work out the height from the ratio, and `max-height` still caps it. Newspaper's hero already does this. The variant should be the one in `src` (`bestvariant(2400)`).
- **Editorial's hero isn't affected:** its box has a fixed height. (The Editorial fix in 0.6.1, obscura-syb2, was about the thumbnails.)

## Same pattern elsewhere

Found by searching for `<img>` without `width`; whether the page really moves depends on the CSS, so measure before changing anything:

- Photo page in Kiezkicker and Editorial (`photo.html`): `width: 100%; height: auto`, with the details below the photo. The likeliest second case.
- Photos in posts and pages, all themes: `src/responsive.ts` and `src/rendering.ts` emit no sizes.
- Newspaper: `blog-index.html`, and one list in `homepage.html`.
- Gallery, tag and location index pages: probably fine where the CSS sets a fixed ratio.

## Tasks

- [ ] Measure the homepage with delayed images on a copy of a real site: desktop, 820px and phone, in Chromium, Firefox and WebKit, with a landscape and a portrait hero
- [ ] If confirmed: failing test in `themes/kiezkicker/tests/`, then `width` and `height` on the hero
- [ ] Measure again; the loaded page must look the same as before (crop, border, 80vh cap)
- [ ] Measure the other places above; fix them here if it's the same small change, otherwise open a ticket
- [ ] Docs: Kiezkicker README if it says what the tests cover; "Rules Every Theme Must Follow" in `docs/theming.md` if reserving space for photos should be a rule
