import { Box, Text, useInput, usePaste } from 'ink';
import { blockedHint } from '../sidecar-session.js';
import { LABEL_WIDTH, type Navigate } from './field-types.js';

export interface BlockedFieldProps {
  readonly label: string;
  /** What could be read, such as the other tags; may be empty. */
  readonly value: string;
  readonly focused: boolean;
  /** A key that would have changed the field. */
  readonly onAttempt: () => void;
  readonly onNavigate: (to: Navigate) => void;
}

/**
 * Stands in for any field whose value the editor can't read (ADR-023): it
 * can be passed through like the others, but never changed.
 */
export function BlockedField({
  label,
  value,
  focused,
  onAttempt,
  onNavigate,
}: BlockedFieldProps): React.JSX.Element {
  useInput(
    (input, key) => {
      if (key.pageUp || key.pageDown) {
        onNavigate(key.pageUp ? 'previous-photo' : 'next-photo');
      } else if ((key.tab && !key.shift) || key.downArrow || key.return) {
        onNavigate('next');
      } else if (key.tab || key.upArrow) {
        onNavigate('previous');
      } else if (key.escape) {
        onNavigate('exit');
      } else if (!(key.ctrl && input === 'c')) {
        onAttempt();
      }
    },
    { isActive: focused },
  );
  usePaste(onAttempt, { isActive: focused });

  return (
    <Box>
      <Box width={LABEL_WIDTH} flexShrink={0}>
        <Text
          bold={focused}
          {...(focused ? { color: 'cyan' } : { dimColor: true })}
        >
          {label}
        </Text>
      </Box>
      <Text color="yellow" wrap="truncate">
        {blockedHint(value)}
      </Text>
    </Box>
  );
}
