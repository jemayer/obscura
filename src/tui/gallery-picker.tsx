import { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import type { GalleryCount } from '../sidecar-filters.js';
import { KeyBar } from './key-bar.js';
import type { GalleryEntry } from '../types.js';

export interface GalleryPickerProps {
  readonly galleries: readonly GalleryEntry[];
  readonly counts?: ReadonlyMap<string, GalleryCount>;
  readonly onPick: (slugs: readonly string[]) => void;
  readonly onCancel: () => void;
}

const BAR_WIDTH = 10;
const MAX_NAME = 24;
const GAP = '   ';

interface Option {
  readonly slugs: readonly string[];
  readonly label: string;
  readonly count: GalleryCount | undefined;
}

function clip(text: string, width: number): string {
  return text.length <= width ? text : `${text.slice(0, width - 1)}…`;
}

/** Complete photos as a bar of BAR_WIDTH cells. */
function bar(count: GalleryCount): {
  readonly done: string;
  readonly todo: string;
} {
  const filled = Math.round(
    ((count.photos - count.incomplete) / count.photos) * BAR_WIDTH,
  );
  return { done: '█'.repeat(filled), todo: '░'.repeat(BAR_WIDTH - filled) };
}

function Row({
  option,
  selected,
  nameWidth,
  numberWidth,
}: {
  readonly option: Option;
  readonly selected: boolean;
  readonly nameWidth: number;
  readonly numberWidth: number;
}): React.JSX.Element {
  const { count } = option;
  const name = clip(option.label, nameWidth).padEnd(nameWidth);
  return (
    <Text>
      <Text color="cyan">{selected ? '▸ ' : '  '}</Text>
      <Text bold={selected} {...(selected ? { color: 'cyan' } : {})}>
        {name}
      </Text>
      {count === undefined ? null : (
        <>
          <Text dimColor>
            {GAP}
            {String(count.photos).padStart(numberWidth)}{' '}
            {count.photos === 1 ? 'photo ' : 'photos'}
            {GAP}
          </Text>
          {count.photos === 0 ? (
            <Text dimColor>empty</Text>
          ) : (
            <>
              <Text color="green">{bar(count).done}</Text>
              <Text dimColor>{bar(count).todo}</Text>
              <Text>{'  '}</Text>
              {count.incomplete === 0 ? (
                <Text color="green">complete</Text>
              ) : (
                <Text color="yellow">
                  {String(count.incomplete)} incomplete
                </Text>
              )}
            </>
          )}
        </>
      )}
    </Text>
  );
}

/** Which galleries to edit: one, or all of them. */
export function GalleryPicker({
  galleries,
  counts,
  onPick,
  onCancel,
}: GalleryPickerProps): React.JSX.Element {
  const total = counts
    ? [...counts.values()].reduce(
        (a, b) => ({
          photos: a.photos + b.photos,
          incomplete: a.incomplete + b.incomplete,
        }),
        { photos: 0, incomplete: 0 },
      )
    : undefined;
  const options: readonly Option[] = [
    ...galleries.map((g) => ({
      slugs: [g.slug],
      label: g.title,
      count: counts
        ? (counts.get(g.slug) ?? { photos: 0, incomplete: 0 })
        : undefined,
    })),
    {
      slugs: galleries.map((g) => g.slug),
      label: 'All galleries',
      count: total,
    },
  ];
  const [selected, setSelected] = useState(0);

  useInput((input, key) => {
    if (key.upArrow) setSelected((i) => Math.max(0, i - 1));
    else if (key.downArrow) {
      setSelected((i) => Math.min(options.length - 1, i + 1));
    } else if (key.return) {
      const option = options[selected];
      if (option) onPick(option.slugs);
    } else if (key.escape || input === 'q') onCancel();
  });

  const nameWidth = Math.min(
    MAX_NAME,
    Math.max(...options.map((o) => o.label.length)),
  );
  const numberWidth = String(total?.photos ?? 0).length;
  const all = options.length - 1;
  const allOption = options[all];

  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor="gray"
      paddingX={2}
      paddingY={1}
    >
      <Text bold>Which galleries?</Text>
      <Text dimColor>
        Incomplete: title, location, caption or tags still missing.
      </Text>
      <Text> </Text>
      {options.slice(0, all).map((o, i) => (
        <Row
          key={o.slugs.join(',')}
          option={o}
          selected={i === selected}
          nameWidth={nameWidth}
          numberWidth={numberWidth}
        />
      ))}
      <Box
        borderStyle="single"
        borderColor="gray"
        borderTop
        borderBottom={false}
        borderLeft={false}
        borderRight={false}
      />
      {allOption ? (
        <Row
          option={allOption}
          selected={selected === all}
          nameWidth={nameWidth}
          numberWidth={numberWidth}
        />
      ) : null}
      <Text> </Text>
      <KeyBar context="picker" />
    </Box>
  );
}
