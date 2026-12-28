import { Box, Text, useInput } from 'ink';
import { LABEL_WIDTH, type Navigate } from './field-types.js';

export interface ListedFieldProps {
  /** False for a hidden photo (`listed: false`). */
  readonly value: boolean;
  /** A `listed` the build can't read, as YAML text; left out once a change is pending. */
  readonly unreadable?: string;
  readonly focused: boolean;
  readonly onChange: (listed: boolean) => void;
  readonly onNavigate: (to: Navigate) => void;
}

/**
 * Whether the photo is listed: yes or no (obscura-ss7b). Space, ← and →
 * toggle; the other keys move on like in the License field.
 */
export function ListedField({
  value,
  unreadable,
  focused,
  onChange,
  onNavigate,
}: ListedFieldProps): React.JSX.Element {
  useInput(
    (input, key) => {
      if (input === ' ' || key.leftArrow || key.rightArrow) {
        onChange(!value);
        return;
      }
      if (key.pageUp || key.pageDown) {
        onNavigate(key.pageUp ? 'previous-photo' : 'next-photo');
        return;
      }
      if ((key.tab && !key.shift) || key.downArrow || key.return) {
        onNavigate('next');
        return;
      }
      if ((key.tab && key.shift) || key.upArrow) {
        onNavigate('previous');
        return;
      }
      if (key.escape) onNavigate('exit');
    },
    { isActive: focused },
  );

  const written =
    unreadable === '' ? 'listed: with no value' : `listed: ${unreadable ?? ''}`;
  return (
    <Box>
      <Box width={LABEL_WIDTH} flexShrink={0}>
        <Text
          bold={focused}
          {...(focused ? { color: 'cyan' } : { dimColor: true })}
        >
          Listed
        </Text>
      </Box>
      {focused ? <Text dimColor>◂ </Text> : null}
      <Text>{value ? 'yes' : 'no'}</Text>
      {focused ? <Text dimColor> ▸</Text> : null}
      {unreadable !== undefined ? (
        <Text dimColor wrap="truncate">
          {' '}
          ({written} isn't read; any change fixes it)
        </Text>
      ) : null}
    </Box>
  );
}
