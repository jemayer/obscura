import { Box, Text } from 'ink';
import type { Message } from '../messages.js';
import { wrapWords } from './gallery-picker.js';

const MORE_HINT = 'enlarge the window, or run npm run validate.';

/**
 * Start-up warnings as the build prints them: ⚠ before the text, details
 * indented, long lines wrapped under the text. At most `maxRows` lines,
 * whole warnings only: when some don't fit, the last line counts them.
 * Empty when not even one warning fits (see warningSummary).
 */
export function warningLines(
  messages: readonly Message[],
  width: number,
  maxRows: number,
): readonly string[] {
  const blocks = messages.map((m) => [
    ...wrapWords(m.text, width - 2).map((l, i) => (i === 0 ? '⚠ ' : '  ') + l),
    ...(m.details ?? []).flatMap((d) =>
      wrapWords(d, width - 2).map((l) => `  ${l}`),
    ),
  ]);
  const all = blocks.flat();
  if (all.length <= maxRows) return all;
  const lines: string[] = [];
  let shown = 0;
  for (const block of blocks) {
    // Room for this warning and the line that counts the rest
    if (lines.length + block.length + 1 > maxRows) break;
    lines.push(...block);
    shown += 1;
  }
  if (shown === 0) return [];
  const rest = messages.length - shown;
  lines.push(`… ${String(rest)} more ${plural(rest)}: ${MORE_HINT}`);
  return lines;
}

/** The status line's text when no warning fits below the frame. */
export function warningSummary(count: number): string {
  return `⚠ ${String(count)} ${plural(count)}: enlarge the window to see them, or run npm run validate.`;
}

function plural(count: number): string {
  return count === 1 ? 'warning' : 'warnings';
}

/** The lines from warningLines, after one empty line, in the build's yellow. */
export function WarningsBlock({
  lines,
}: {
  readonly lines: readonly string[];
}): React.JSX.Element {
  return (
    <Box flexDirection="column">
      <Text> </Text>
      {lines.map((line, i) => (
        <Text key={i} color="yellow" bold wrap="truncate">
          {line}
        </Text>
      ))}
    </Box>
  );
}
