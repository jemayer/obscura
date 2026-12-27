import { useEffect, useRef, useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { KNOWN_LICENSE_TYPES, LICENSE_LABELS } from '../types.js';
import { LABEL_WIDTH, type Navigate } from './field-types.js';
import { editText, type TextEditState } from './text-edit.js';
import { withCursor } from './text-field.js';

export interface LicenseFieldProps {
  /** The photo's own license; `undefined` = the site default applies. */
  readonly value: string | undefined;
  readonly defaultLicense: string;
  readonly focused: boolean;
  /** `null` = back to the site default. */
  readonly onChange: (value: string | null) => void;
  readonly onNavigate: (to: Navigate) => void;
}

const label = (license: string): string => LICENSE_LABELS[license] ?? license;

/**
 * License as a choice: site default, the known licenses, or custom text.
 * ←/→ switch, round and round; "custom text…" is passed like any other
 * option, and Enter on it starts typing, Enter again keeps the text.
 */
export function LicenseField({
  value,
  defaultLicense,
  focused,
  onChange,
  onNavigate,
}: LicenseFieldProps): React.JSX.Element {
  const custom =
    value !== undefined &&
    !(KNOWN_LICENSE_TYPES as readonly string[]).includes(value);
  const options: readonly (string | null)[] = [
    null,
    ...KNOWN_LICENSE_TYPES,
    custom ? value : '',
  ];
  const index = value === undefined ? 0 : options.indexOf(value);
  // Resting on "custom text…": shown, but the value is unchanged until
  // something is typed.
  const [onCustom, setOnCustom] = useState(false);
  const shownIndex = onCustom ? options.length - 1 : index;
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!focused) {
      setOnCustom(false);
      setEditing(false);
    }
  }, [focused]);
  const text = useRef<TextEditState>({ value: '', cursor: 0 });
  const [, redraw] = useState(0);

  useInput(
    (input, key) => {
      if (editing) {
        const keep = (): void => {
          if (text.current.value.trim() !== '') {
            onChange(text.current.value.trim());
            setOnCustom(false);
          }
        };
        if (key.ctrl && input === 'c') {
          keep(); // the app saves and quits
          return;
        }
        if (key.return) {
          setEditing(false);
          keep();
          return;
        }
        if (key.escape) {
          setEditing(false);
          return;
        }
        const next = editText(text.current, input, key);
        if (next) {
          text.current = next;
          redraw((n) => n + 1);
        }
        return;
      }
      if (key.leftArrow || key.rightArrow) {
        const step = key.leftArrow ? -1 : 1;
        const next = (shownIndex + step + options.length) % options.length;
        const option = options[next];
        if (option === '' || option === undefined) setOnCustom(true);
        else {
          setOnCustom(false);
          onChange(option);
        }
        return;
      }
      if (key.return && (onCustom || custom)) {
        const start = custom ? value : '';
        text.current = { value: start, cursor: start.length };
        setEditing(true);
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

  let shown: React.JSX.Element;
  if (editing)
    shown = withCursor(text.current.value, text.current.cursor, true);
  else if (onCustom) {
    shown = <Text dimColor>custom text… (Enter to type)</Text>;
  } else if (value === undefined) {
    shown = <Text>site default ({label(defaultLicense)})</Text>;
  } else shown = <Text>{label(value)}</Text>;

  return (
    <Box>
      <Box width={LABEL_WIDTH} flexShrink={0}>
        <Text
          bold={focused}
          {...(focused ? { color: 'cyan' } : { dimColor: true })}
        >
          License
        </Text>
      </Box>
      {focused && !editing ? <Text dimColor>◂ </Text> : null}
      {shown}
      {focused && !editing ? <Text dimColor> ▸</Text> : null}
    </Box>
  );
}
