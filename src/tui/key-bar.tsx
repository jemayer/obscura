import { Box, Text, useWindowSize } from 'ink';

export interface KeyHint {
  readonly key: string;
  readonly action: string;
}

const HINTS = {
  list: [
    { key: '↑↓', action: 'photo' },
    { key: 'Tab', action: 'fields' },
    { key: 'u', action: 'undo' },
    { key: 'p', action: 'copy previous' },
    { key: 'h', action: 'hide/show' },
    { key: 'f', action: 'filter' },
    { key: 's', action: 'sort' },
    { key: 'n', action: 'names' },
    { key: 'g', action: 'galleries' },
    { key: 'q', action: 'quit' },
  ],
  field: [
    { key: 'Tab/↓', action: 'next field' },
    { key: 'Shift-Tab/↑', action: 'previous' },
    { key: 'PgUp/PgDn', action: 'photo' },
    { key: 'Enter', action: 'take suggestion' },
    { key: 'Esc', action: 'close list / back' },
  ],
  tags: [
    { key: '←', action: 'select tag' },
    { key: '⌫', action: 'remove' },
    { key: ',', action: 'add as typed' },
    { key: 'Enter', action: 'take suggestion' },
    { key: 'Tab', action: 'next field' },
    { key: 'PgUp/PgDn', action: 'photo' },
    { key: 'Esc', action: 'back' },
  ],
  picker: [
    { key: '↑↓', action: 'choose' },
    { key: 'Enter', action: 'start' },
    { key: 'q', action: 'quit' },
  ],
  pickerToggle: [
    { key: '↑↓', action: 'choose' },
    { key: 'Enter', action: 'start' },
    { key: 'h', action: 'hide/show' },
    { key: 'q', action: 'quit' },
  ],
} as const satisfies Record<string, readonly KeyHint[]>;

export type KeyBarContext = keyof typeof HINTS;

const SEPARATOR = ' · ';

/**
 * The hints split into lines of at most `width` columns (each line starts
 * with one space), so nothing is cut off on narrow terminals.
 */
export function keyBarLines(
  context: KeyBarContext,
  width: number,
): readonly (readonly KeyHint[])[] {
  const lines: KeyHint[][] = [];
  let line: KeyHint[] = [];
  let used = 1;
  for (const hint of HINTS[context]) {
    const size = hint.key.length + 1 + hint.action.length;
    const extra = line.length === 0 ? size : SEPARATOR.length + size;
    if (line.length > 0 && used + extra > width) {
      lines.push(line);
      line = [];
      used = 1 + size;
    } else used += extra;
    line.push(hint);
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

export interface KeyBarProps {
  readonly context: KeyBarContext;
  /** Default: the terminal's width. The bar wraps when it doesn't fit. */
  readonly width?: number;
}

/** The keys that work right now, at the bottom: keys in colour. */
export function KeyBar({ context, width }: KeyBarProps): React.JSX.Element {
  const { columns } = useWindowSize();
  return (
    <Box flexDirection="column">
      {keyBarLines(context, width ?? columns).map((line, i) => (
        <Text key={String(i)} wrap="truncate">
          {' '}
          {line.map((hint, j) => (
            <Text key={hint.key}>
              {j > 0 ? <Text dimColor>{SEPARATOR}</Text> : null}
              <Text color="cyan" bold>
                {hint.key}
              </Text>
              <Text dimColor> {hint.action}</Text>
            </Text>
          ))}
        </Text>
      ))}
    </Box>
  );
}
