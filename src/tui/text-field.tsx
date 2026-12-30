import { useEffect, useRef, useState } from 'react';
import { Box, Text, useInput, usePaste } from 'ink';
import {
  rankSuggestions,
  type Slugify,
  type Suggestion,
} from '../suggestions.js';
import { LABEL_WIDTH, type Navigate } from './field-types.js';
import { SuggestionList } from './suggestion-list.js';
import {
  editText,
  insertText,
  wrapText,
  type TextEditState,
} from './text-edit.js';

export interface TextFieldProps {
  readonly label: string;
  readonly value: string;
  readonly focused: boolean;
  readonly onChange: (value: string) => void;
  readonly onNavigate: (to: Navigate) => void;
  /** Wraps over several lines (captions). */
  readonly multiline?: boolean;
  /** Fewer lines than usual for a multiline field, when space is short. */
  readonly maxLines?: number;
  /** Width of the whole field including the label. */
  readonly width?: number;
  readonly suggestionPool?: readonly Suggestion[];
  readonly slugify?: Slugify;
  /** Suggested first when the field is empty: the previous photo's value. */
  readonly previous?: string;
  /** Shown dimmed while the field is empty: what applies then. */
  readonly placeholder?: string;
  /** A note under the field, e.g. that an existing spelling will be used. */
  readonly hint?: string;
}

/** Lines a multiline field shows at most. */
export const MAX_LINES = 3;

/** Text with the cursor drawn as an inverted cell. */
export function withCursor(
  text: string,
  cursor: number,
  show: boolean,
): React.JSX.Element {
  if (!show) return <Text>{text}</Text>;
  return (
    <Text>
      {text.slice(0, cursor)}
      <Text inverse>{text[cursor] ?? ' '}</Text>
      {text.slice(cursor + 1)}
    </Text>
  );
}

/** One editable field: title, location, caption or photographer. */
export function TextField({
  label,
  value,
  focused,
  onChange,
  onNavigate,
  multiline = false,
  maxLines = MAX_LINES,
  width = 70,
  suggestionPool,
  slugify,
  previous,
  placeholder,
  hint,
}: TextFieldProps): React.JSX.Element {
  // The latest text and cursor, ahead of the parent's next render, so fast
  // typing never edits a stale value.
  const latest = useRef<TextEditState>({ value, cursor: value.length });
  const [cursor, setCursor] = useState(value.length);
  // The highlighted suggestion (-1: none). Typing highlights the best match;
  // a field only passed through highlights nothing, so Enter keeps it.
  const [selected, setSelected] = useState(-1);
  // Esc closed the list; typing opens it again.
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (latest.current.value !== value) {
      latest.current = { value, cursor: value.length };
      setCursor(value.length);
    }
  }, [value]);

  const items =
    focused && !dismissed && suggestionPool && slugify
      ? rankSuggestions(suggestionPool, value, slugify, {
          ...(previous !== undefined ? { previous } : {}),
        }).filter((s) => s.value !== value)
      : [];

  const update = (next: TextEditState): void => {
    const changed = next.value !== latest.current.value;
    latest.current = next;
    setCursor(next.cursor);
    if (changed) {
      setSelected(next.value === '' ? -1 : 0);
      setDismissed(false);
      onChange(next.value);
    }
  };

  const accept = (s: Suggestion): void => {
    update({ value: s.value, cursor: s.value.length });
    setSelected(-1);
  };

  useInput(
    (input, key) => {
      const state = latest.current;
      const pick = selected >= 0 ? items[selected] : undefined;
      // Tab and Shift-Tab: always the next/previous field, keeping the text.
      if (key.tab) {
        onNavigate(key.shift ? 'previous' : 'next');
        return;
      }
      // PgUp/PgDn: the same field on the previous/next photo.
      if (key.pageUp || key.pageDown) {
        onNavigate(key.pageUp ? 'previous-photo' : 'next-photo');
        return;
      }
      // ↑↓: through the suggestions while the list is open, else fields.
      if (key.downArrow) {
        if (items.length > 0 && selected < items.length - 1) {
          setSelected(selected + 1);
        } else if (items.length === 0) onNavigate('next');
        return;
      }
      if (key.upArrow) {
        if (items.length > 0 && selected >= 0) setSelected(selected - 1);
        else onNavigate('previous');
        return;
      }
      // Enter: take the highlighted suggestion, then the next field.
      if (key.return) {
        if (pick) accept(pick);
        onNavigate('next');
        return;
      }
      if (key.escape) {
        // Close the list while a suggestion is highlighted, else go back.
        if (items.length > 0 && selected >= 0) {
          setDismissed(true);
          setSelected(-1);
        } else onNavigate('exit');
        return;
      }
      const next = editText(state, input, key);
      if (next) update(next);
    },
    { isActive: focused },
  );

  usePaste(
    (text) => {
      update(insertText(latest.current, text));
    },
    { isActive: focused },
  );

  // One cell is kept free for a trailing space or the cursor after the text.
  const textWidth = Math.max(10, width - LABEL_WIDTH - 1);
  const shown = focused ? latest.current.value : value;
  const shownCursor = Math.min(cursor, shown.length);
  let body: React.JSX.Element;
  if (multiline) {
    const lines = wrapText(shown, textWidth);
    let offset = 0;
    let cursorLine = 0;
    for (const [i, line] of lines.entries()) {
      if (shownCursor >= offset && shownCursor <= offset + line.length) {
        cursorLine = i;
      }
      offset += line.length;
    }
    // Focused: the lines around the cursor. Otherwise: the beginning.
    const first = focused
      ? Math.max(
          0,
          Math.min(cursorLine - maxLines + 1, lines.length - maxLines),
        )
      : 0;
    let start = lines.slice(0, first).join('').length;
    body = (
      <Box flexDirection="column">
        {lines.slice(first, first + maxLines).map((line, i) => {
          const lineStart = start;
          start += line.length;
          const here =
            focused &&
            shownCursor >= lineStart &&
            (shownCursor < lineStart + line.length ||
              first + i === lines.length - 1);
          return (
            <Box key={String(first + i)} width={textWidth + 1}>
              {withCursor(line, shownCursor - lineStart, here)}
            </Box>
          );
        })}
      </Box>
    );
  } else {
    body = (
      <Box width={textWidth}>
        {placeholder !== undefined && shown === '' ? (
          <Text wrap="truncate">
            {focused ? <Text inverse> </Text> : null}
            <Text dimColor>{placeholder}</Text>
          </Text>
        ) : (
          withCursor(shown, shownCursor, focused)
        )}
      </Box>
    );
  }

  return (
    <Box flexDirection="column">
      <Box>
        <Box width={LABEL_WIDTH} flexShrink={0}>
          <Text
            bold={focused}
            {...(focused ? { color: 'cyan' } : { dimColor: true })}
          >
            {label}
          </Text>
        </Box>
        {body}
      </Box>
      <SuggestionList items={items} selected={selected} />
      {hint !== undefined ? (
        <Box marginLeft={LABEL_WIDTH}>
          <Text color="yellow">{hint}</Text>
        </Box>
      ) : null}
    </Box>
  );
}
