import { useRef, useState } from 'react';
import { Box, Text, useInput, usePaste } from 'ink';
import { slugifyTag } from '../slugs.js';
import {
  canonicalSpelling,
  parseTagInput,
  rankSuggestions,
  similarTo,
  type Suggestion,
} from '../suggestions.js';
import { LABEL_WIDTH, type Navigate } from './field-types.js';
import { SuggestionList } from './suggestion-list.js';
import { editText, insertText, type TextEditState } from './text-edit.js';
import { withCursor } from './text-field.js';

export interface TagFieldProps {
  readonly tags: readonly string[];
  readonly focused: boolean;
  readonly pool: readonly Suggestion[];
  readonly onChange: (tags: readonly string[]) => void;
  readonly onNavigate: (to: Navigate) => void;
}

const EMPTY: TextEditState = { value: '', cursor: 0 };

/**
 * Tags as a row of chips plus an input. Enter adds the highlighted
 * suggestion (or what was typed, if nothing matches); comma and Tab add
 * exactly what was typed, lowercased. Backspace in an empty input removes
 * the last tag. ← at the start of the input moves on to the tags, ←/→ move
 * between them, and Backspace or Delete removes the selected one.
 */
export function TagField({
  tags,
  focused,
  pool,
  onChange,
  onNavigate,
}: TagFieldProps): React.JSX.Element {
  const input = useRef<TextEditState>(EMPTY);
  const current = useRef<readonly string[]>(tags);
  current.current = tags;
  const [, redraw] = useState(0);
  // The highlighted suggestion (-1: none); typing highlights the best match.
  const [selected, setSelected] = useState(-1);
  // Esc closed the list; typing opens it again.
  const [dismissed, setDismissed] = useState(false);
  // The selected tag (←), or null while typing.
  const [chip, setChip] = useState<number | null>(null);

  const buffer = input.current.value;
  const items =
    focused && !dismissed
      ? rankSuggestions(pool, buffer, slugifyTag, { exclude: tags })
      : [];
  const similar =
    buffer.trim() !== '' ? similarTo(pool, buffer, slugifyTag) : undefined;

  const setInput = (next: TextEditState): void => {
    input.current = next;
    setSelected(next.value.trim() === '' ? -1 : 0);
    setDismissed(false);
    redraw((n) => n + 1);
  };

  const add = (pieces: readonly string[]): void => {
    const have = new Set(current.current.map(slugifyTag));
    const added: string[] = [];
    for (const piece of pieces) {
      const tag = canonicalSpelling(pool, piece, slugifyTag).toLowerCase();
      const slug = slugifyTag(tag);
      if (have.has(slug)) continue;
      have.add(slug);
      added.push(tag);
    }
    setInput(EMPTY);
    if (added.length > 0) {
      const next = [...current.current, ...added];
      current.current = next;
      onChange(next);
    }
  };

  const typed = (text: string): void => {
    const next = insertText(input.current, text);
    if (next.value.includes(',')) add(parseTagInput(next.value));
    else setInput(next);
  };

  /** Keeps what was typed but not yet confirmed. */
  const commit = (): void => {
    if (input.current.value.trim() !== '') {
      add(parseTagInput(input.current.value));
    }
  };
  const leave = (to: Navigate): void => {
    commit();
    onNavigate(to);
  };

  useInput(
    (key_input, key) => {
      const buf = input.current.value;
      if (key.ctrl && key_input === 'c') {
        commit(); // the app saves and quits
        return;
      }
      if (chip !== null) {
        const list = current.current;
        if (key.leftArrow) {
          setChip(Math.max(0, chip - 1));
          return;
        }
        if (key.rightArrow) {
          setChip(chip + 1 < list.length ? chip + 1 : null);
          return;
        }
        if (key.backspace || key.delete) {
          const next = list.filter((_, i) => i !== chip);
          current.current = next;
          onChange(next);
          setChip(next.length === 0 ? null : Math.max(0, chip - 1));
          return;
        }
        setChip(null);
        if (key.escape) return;
        // Anything else: back to the input, and handle the key there.
      } else if (
        key.leftArrow &&
        input.current.cursor === 0 &&
        current.current.length > 0
      ) {
        setChip(current.current.length - 1);
        return;
      }
      // Tab and Shift-Tab: always the next/previous field, keeping the text.
      if (key.tab) {
        leave(key.shift ? 'previous' : 'next');
        return;
      }
      // PgUp/PgDn: the tags of the previous/next photo, keeping the text.
      if (key.pageUp || key.pageDown) {
        leave(key.pageUp ? 'previous-photo' : 'next-photo');
        return;
      }
      if (key.return) {
        const pick = selected >= 0 ? items[selected] : undefined;
        if (pick) add([pick.value]);
        else if (buf.trim() !== '') add(parseTagInput(buf));
        else onNavigate('next');
        return;
      }
      if ((key.backspace || key.delete) && buf === '') {
        if (current.current.length > 0) {
          const next = current.current.slice(0, -1);
          current.current = next;
          onChange(next);
        }
        return;
      }
      if (key.downArrow) {
        if (items.length > 0 && selected < items.length - 1) {
          setSelected(selected + 1);
        } else if (items.length === 0) leave('next');
        return;
      }
      if (key.upArrow) {
        if (items.length > 0 && selected >= 0) setSelected(selected - 1);
        else leave('previous');
        return;
      }
      if (key.escape) {
        // Close the list while a suggestion is highlighted, else go back.
        if (items.length > 0 && selected >= 0) {
          setDismissed(true);
          setSelected(-1);
        } else leave('exit');
        return;
      }
      if (key_input !== '' && !key.ctrl && !key.meta) {
        typed(key_input);
        return;
      }
      const next = editText(input.current, key_input, key);
      if (next) setInput(next);
    },
    { isActive: focused },
  );

  usePaste(typed, { isActive: focused });

  return (
    <Box flexDirection="column">
      <Box flexWrap="wrap">
        <Box width={LABEL_WIDTH} flexShrink={0}>
          <Text
            bold={focused}
            {...(focused ? { color: 'cyan' } : { dimColor: true })}
          >
            Tags
          </Text>
        </Box>
        {tags.map((tag, i) => (
          <Box key={tag} marginRight={2}>
            {focused && i === chip ? (
              <Text color="cyan" inverse>
                [{tag} ✕]
              </Text>
            ) : (
              <Text>
                {tag}
                {focused ? <Text dimColor> ✕</Text> : null}
              </Text>
            )}
          </Box>
        ))}
        {focused && chip === null
          ? withCursor(buffer, input.current.cursor, true)
          : null}
      </Box>
      <SuggestionList items={items} selected={selected} />
      {similar ? (
        <Box marginLeft={LABEL_WIDTH}>
          <Text color="yellow">similar to {similar.value}</Text>
        </Box>
      ) : null}
    </Box>
  );
}
