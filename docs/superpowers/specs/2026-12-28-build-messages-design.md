# Build messages as data (obscura-58u6)

## Why

Build messages are finished strings: `⚠ ` and the indented second line are
written into the text at about ten places, the reporters only add blank lines
(and the live view its colours), `npm run validate` prints on its own, and
`npm run dev` prints only the notices of a build result. The look is a
convention (CONTRIBUTING.md, "Build Output") that every message has to repeat.
The maintainer wants the reporters to own the look, so a format change later is
one edit, and every command shows the same messages.

## Goals

- A message says what kind it is and what it says; one renderer decides how it
  looks (symbol, indent) and one layout decides the spacing.
- Every command that shows a build uses them: `npm run build` (plain and live
  view), `npm run dev`, `npm run sidecar -- --build`, `npm run validate`.
- `npm run dev` shows all warnings of a build, like `npm run build`: the
  end-of-build ones (slug collisions, outdated slugs, the EXIF summary) were
  missing. *(maintainer decision)*
- Output of `npm run build`, the live view and `validate` stays identical to
  today, character for character.

## Non-goals

- No message ids or filtering (approach C, left out).
- No change to the wording of any message.
- `site:recover` writes its warnings into a report file: untouched.
- `validate`'s checklist lines (`  ✓ site.yaml`) stay as they are.

## Approach (A, chosen by the maintainer)

Considered:

- **A. Messages as data, one renderer.** Chosen: the reporters own the look,
  and the event type stops mixing notices and status lines.
- **B. Helper functions that return finished strings.** One place for the
  format, but the reporters still see only strings and can't space or colour
  by kind; the notice/status mix stays.
- **C. A plus an id per message.** Nothing needs ids today.

## Design

**`src/messages.ts`** (new):

```ts
type MessageKind = 'warning' | 'notice' | 'status' | 'error';
interface Message {
  readonly kind: MessageKind;
  readonly text: string;               // first line, no symbol
  readonly details?: readonly string[]; // following lines, no indent
}
function renderMessage(message: Message): string; // lines joined by \n
```

`renderMessage` puts `⚠ ` / `ℹ ` / nothing / `✗ ` before the text and two
spaces before each detail line. Today's texts map onto it:
`{ kind: 'warning', text: 'Folder … no gallery configuration.', details: ['Add an entry …'] }`;
the EXIF list keeps its `- path (issues)` and `Tip:` lines as details; an error
is `{ kind: 'error', text: 'Build failed: a', details: ['Caused by: b'] }`.

**Spacing** lives in one layout used by every reporter, written down from what
the output does today:

- a warning or an error stands as a block: one empty line before and after;
- notices come together, after one empty line;
- status lines get no empty lines;
- never two empty lines in a row.

**Events:** `{ type: 'notice' }` and `{ type: 'warning' }` become one
`{ type: 'message'; message: Message }`. The image cache lines become `status`,
which is what they are. `photo`, `stage-*` and `pruned` stay; the pruned list
is shown as a status message by the reporter.

**`BuildResult`:** `warnings` and `notices` become `messages: readonly Message[]`
(notices and end-of-build warnings). `exifWarnings` stays structured; the
reporter turns it into the summary or, with `--with-warnings`, the list, as
`warning` messages, shown after the other warnings.

**Producers return `Message`s instead of strings:** gallery folder warnings,
`imageConfigWarnings`, the small-source image warning (`onWarning`), the slug
collision, the outdated slug, the EXIF summary and list, the language notice,
the image cache status lines.

**Consumers:**

- plain reporter and live view: render and lay out messages; the live view
  colours by kind (warning → warn tone, notice/status → info).
- `npm run dev`: uses the plain reporter's event handling and the same
  end-of-build messages as `npm run build`. It keeps its own header and summary
  lines (`✓ Built …`, `↻ Change detected`, `✓ Rebuilt …`); its failure lines
  become `error` messages.
- `npm run validate`: its warnings are messages, shown through the same layout.

**Docs:** CONTRIBUTING.md "Build Output" says to create a `Message` of the
right kind and never write symbols or indents into the text.

## Left to the builder

- Function and file names besides `Message`, `MessageKind`, `renderMessage`.
- Whether the layout is a function over a list of messages or a small stateful
  helper (the plain reporter already tracks "last line was empty").
- How the live view stores tone per line.

## Proof

- Every existing test that pins exact output (reporters, live view, message
  texts) keeps passing with its expected strings unchanged; message-site tests
  compare `Message` objects instead of strings.
- New tests: `renderMessage` per kind, the layout rules, and `npm run dev`
  showing an end-of-build warning.
