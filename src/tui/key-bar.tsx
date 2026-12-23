import { Text } from 'ink';

const HINTS = {
  list: '↑↓ photo · Tab fields · u undo · p copy previous · f filter · g galleries · q quit',
  field:
    'Tab/↓ next field · Shift-Tab/↑ previous · Enter take suggestion · Esc close list / back',
  tags: '← select tag · ⌫ remove · , add as typed · Enter take suggestion · Tab next field · Esc back',
} as const;

export interface KeyBarProps {
  readonly context: keyof typeof HINTS;
}

/** The keys that work right now, always on the last line. */
export function KeyBar({ context }: KeyBarProps): React.JSX.Element {
  return (
    <Text dimColor wrap="truncate">
      {' '}
      {HINTS[context]}
    </Text>
  );
}
