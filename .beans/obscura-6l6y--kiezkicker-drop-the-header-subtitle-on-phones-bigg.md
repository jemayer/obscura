---
# obscura-6l6y
title: 'Kiezkicker: drop the header subtitle on phones, bigger title'
status: completed
type: task
priority: normal
created_at: 2026-12-19T20:28:34Z
updated_at: 2026-12-19T20:52:39Z
---

On phones (<48em) the header subtitle wraps raggedly at 320px and shrinks the ransom title to 0.95rem. Hide separator + subtitle below 48em (masthead, <title> and aria-label still carry it) and give the title more room.

- [x] Test: subtitle hidden below 48em, title larger
- [x] CSS change
- [x] Check long titles at 320px, light and dark
- [x] Docs

## Summary of Changes

Below 48em the Kiezkicker header hides the separator and subtitle (still in the markup, aria-label and tab title; the homepage masthead shows it) and sets the ransom title at clamp(1.1rem, 5vw, 1.35rem) instead of 0.95rem. A single word longer than the line now wraps between its letters (inline-flex + wrap on .kk-ransom__w) instead of running into the burger. Test in test/kiezkicker.test.ts, docs line in docs/theming.md. Editorial untouched.

## Follow-up

The subtitle is now left out below 68.75em (wherever it can't share the line with title and menu), not only on phones; the tablet range no longer gives it a line of its own.

## Follow-up 2

The phone title was still small (17.6–21.6px) and rode 2–4px high: the link's line box kept room for descenders under the inline-block letters. Now clamp(1.35rem, 6vw, 1.6rem) (21.6–25.6px), and the link is a wrapping flex row centred on the burger (measured: letters' middle within 0.1px of the burger's at 320/390/767px).
