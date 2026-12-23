import { Box, Text } from 'ink';
import type { Suggestion } from '../suggestions.js';
import { LABEL_WIDTH } from './field-types.js';

export interface SuggestionListProps {
  readonly items: readonly Suggestion[];
  /** Highlighted item, or -1. */
  readonly selected: number;
}

/** Suggestions under a field, with how many photos use each. */
export function SuggestionList({
  items,
  selected,
}: SuggestionListProps): React.JSX.Element | null {
  if (items.length === 0) return null;
  return (
    <Box flexDirection="column" marginLeft={LABEL_WIDTH}>
      {items.map((s, i) => (
        <Text key={s.slug} inverse={i === selected} dimColor={i !== selected}>
          {s.value} ({String(s.count)})
        </Text>
      ))}
    </Box>
  );
}
