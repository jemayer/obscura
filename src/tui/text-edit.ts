import type { Key } from 'ink';

/** A one-line text value and the cursor position in it (0…length). */
export interface TextEditState {
  readonly value: string;
  readonly cursor: number;
}

/**
 * Applies a key press to a text field. Returns `undefined` for keys that
 * aren't text editing (Tab, ↑↓, Enter, Esc, …) so the field can use them for
 * navigation and suggestions.
 */
export function editText(
  state: TextEditState,
  input: string,
  key: Key,
): TextEditState | undefined {
  const { value, cursor } = state;
  const at = (v: string, c: number): TextEditState => ({
    value: v,
    cursor: Math.max(0, Math.min(c, v.length)),
  });

  if (key.backspace) {
    if (cursor === 0) return state;
    return at(value.slice(0, cursor - 1) + value.slice(cursor), cursor - 1);
  }
  // Ink 8 reports the Mac's ⌫ as backspace; delete is the forward key.
  if (key.delete) {
    if (cursor >= value.length) return state;
    return at(value.slice(0, cursor) + value.slice(cursor + 1), cursor);
  }
  if (key.leftArrow) return at(value, cursor - 1);
  if (key.rightArrow) return at(value, cursor + 1);
  if (key.home) return at(value, 0);
  if (key.end) return at(value, value.length);
  if (key.ctrl) {
    if (input === 'a') return at(value, 0);
    if (input === 'e') return at(value, value.length);
    if (input === 'u') return at('', 0);
    return undefined;
  }
  if (
    key.tab ||
    key.return ||
    key.escape ||
    key.upArrow ||
    key.downArrow ||
    key.pageUp ||
    key.pageDown ||
    key.meta ||
    input === ''
  ) {
    return undefined;
  }
  const text = input.replace(/\r?\n|\r/gu, ' ');
  return at(
    value.slice(0, cursor) + text + value.slice(cursor),
    cursor + text.length,
  );
}

/** Inserts pasted text at the cursor (newlines become spaces). */
export function insertText(state: TextEditState, text: string): TextEditState {
  const clean = text.replace(/\r?\n|\r/gu, ' ');
  const value =
    state.value.slice(0, state.cursor) +
    clean +
    state.value.slice(state.cursor);
  return { value, cursor: state.cursor + clean.length };
}

/**
 * Splits text into lines of at most `width` characters at spaces, keeping
 * each space at the end of its line so the lines add up to the text (cursor
 * positions map straight onto lines). Longer words are cut.
 */
export function wrapText(text: string, width: number): readonly string[] {
  const max = Math.max(1, width);
  const words = text.match(/[^ ]+ *| +/gu) ?? [];
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    if (line !== '' && line.length + word.trimEnd().length > max) {
      lines.push(line);
      line = '';
    }
    let rest = word;
    while (rest.trimEnd().length > max) {
      lines.push(rest.slice(0, max));
      rest = rest.slice(max);
    }
    line += rest;
  }
  lines.push(line);
  return lines;
}
