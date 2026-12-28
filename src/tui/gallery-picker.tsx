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
  /** h: hide or show the selected option's galleries; absent: h does nothing. */
  readonly onToggle?: (slugs: readonly string[]) => void;
  /** Whether the key bar offers h. */
  readonly showToggleKey?: boolean;
  /** A line under the list, e.g. what h did. */
  readonly status?: string;
  /** The window's width; rows that would wrap in it lose their bars. */
  readonly width?: number;
  /** Called on every key, before it is handled. */
  readonly onInput?: () => void;
}

const BAR_WIDTH = 10;
/** The box's border and padding, left and right. */
const FRAME_WIDTH = 6;
const MAX_NAME = 24;
const GAP = '   ';

interface Option {
  readonly slugs: readonly string[];
  readonly label: string;
  readonly count: GalleryCount | undefined;
  /** An unlisted gallery (obscura-qtes); never for "All galleries". */
  readonly unlisted: boolean;
}

const NO_PHOTOS: GalleryCount = { photos: 0, incomplete: 0, hidden: 0 };

function clip(text: string, width: number): string {
  return text.length <= width ? text : `${text.slice(0, width - 1)}…`;
}

/** Complete photos as a bar of BAR_WIDTH cells; blank without photos. */
function bar(count: GalleryCount): {
  readonly done: string;
  readonly todo: string;
} {
  if (count.photos === 0) return { done: '', todo: ' '.repeat(BAR_WIDTH) };
  const filled = Math.round(
    ((count.photos - count.incomplete) / count.photos) * BAR_WIDTH,
  );
  return { done: '█'.repeat(filled), todo: '░'.repeat(BAR_WIDTH - filled) };
}

const SUBTITLE = 'Incomplete: title, location, caption or tags still missing.';

/** Lines of at most `width` columns, broken between words. */
export function wrapWords(text: string, width: number): readonly string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line === '') line = word;
    else if (line.length + 1 + word.length <= width) line += ` ${word}`;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

/**
 * At most `max` lines of `width` columns: line breaks kept, long lines
 * wrapped between words, and the last line cut with … if more would follow.
 */
export function statusLines(
  text: string,
  width: number,
  max: number,
): readonly string[] {
  const lines = text.split('\n').flatMap((part) => wrapWords(part, width));
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  const last = kept[max - 1] ?? '';
  kept[max - 1] =
    last.length < width ? `${last}…` : `${last.slice(0, width - 1)}…`;
  return kept;
}

/** How wide each column is, so that every row lines up. */
interface Columns {
  readonly name: number;
  readonly photos: number;
  /** The incomplete counts' digits; 0 when nothing is incomplete. */
  readonly incomplete: number;
  readonly hidden: number;
  /** Whether rows have a bar: all of them or none. */
  readonly bar: boolean;
}

/** "12 incomplete", "complete" or "empty", right-aligned in its column. */
function statusText(count: GalleryCount, columns: Columns): string {
  const text =
    count.photos === 0
      ? 'empty'
      : count.incomplete === 0
        ? 'complete'
        : `${String(count.incomplete)} incomplete`;
  return text.padStart(
    columns.incomplete === 0
      ? 'complete'.length
      : columns.incomplete + ' incomplete'.length,
  );
}

/** How many columns a row takes, as Row draws it. */
function rowWidth(option: Option, columns: Columns): number {
  const { count } = option;
  const lead = 2 + columns.name + GAP.length + 1;
  if (count === undefined) return lead;
  const photos = 1 + columns.photos + 1 + 'photos'.length + GAP.length;
  const hidden =
    count.hidden > 0 ? ' · '.length + columns.hidden + ' hidden'.length : 0;
  const status = statusText(count, columns).length;
  return lead + photos + (columns.bar ? BAR_WIDTH + 2 : 0) + status + hidden;
}

function Row({
  option,
  selected,
  columns,
}: {
  readonly option: Option;
  readonly selected: boolean;
  readonly columns: Columns;
}): React.JSX.Element {
  const { count } = option;
  const name = clip(option.label, columns.name).padEnd(columns.name);
  return (
    <Text>
      <Text color="cyan">{selected ? '▸ ' : '  '}</Text>
      <Text
        bold={selected}
        dimColor={option.unlisted && !selected}
        {...(selected ? { color: 'cyan' } : {})}
      >
        {name}
      </Text>
      <Text dimColor>
        {GAP}
        {option.unlisted ? '⊘' : ' '}
      </Text>
      {count === undefined ? null : (
        <>
          <Text dimColor>
            {' '}
            {String(count.photos).padStart(columns.photos)}{' '}
            {count.photos === 1 ? 'photo ' : 'photos'}
            {GAP}
          </Text>
          {columns.bar ? (
            <>
              <Text color="green">{bar(count).done}</Text>
              <Text dimColor>{bar(count).todo}</Text>
              <Text>{'  '}</Text>
            </>
          ) : null}
          {count.photos === 0 ? (
            <Text dimColor>{statusText(count, columns)}</Text>
          ) : (
            <>
              <Text color={count.incomplete === 0 ? 'green' : 'yellow'}>
                {statusText(count, columns)}
              </Text>
              {count.hidden > 0 ? (
                <Text dimColor>
                  {' · '}
                  {String(count.hidden).padStart(columns.hidden)} hidden
                </Text>
              ) : null}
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
  onToggle,
  showToggleKey = false,
  status,
  width,
  onInput,
}: GalleryPickerProps): React.JSX.Element {
  const total = counts
    ? [...counts.values()].reduce(
        (a, b) => ({
          photos: a.photos + b.photos,
          incomplete: a.incomplete + b.incomplete,
          hidden: a.hidden + b.hidden,
        }),
        NO_PHOTOS,
      )
    : undefined;
  const options: readonly Option[] = [
    ...galleries.map((g) => ({
      slugs: [g.slug],
      label: g.title,
      count: counts ? (counts.get(g.slug) ?? NO_PHOTOS) : undefined,
      unlisted: !g.listed,
    })),
    {
      slugs: galleries.map((g) => g.slug),
      label: 'All galleries',
      count: total,
      unlisted: false,
    },
  ];
  const [selected, setSelected] = useState(0);

  useInput((input, key) => {
    onInput?.();
    if (key.upArrow) setSelected((i) => Math.max(0, i - 1));
    else if (key.downArrow) {
      setSelected((i) => Math.min(options.length - 1, i + 1));
    } else if (key.return) {
      const option = options[selected];
      if (option) onPick(option.slugs);
    } else if (input === 'h' && onToggle) {
      const option = options[selected];
      if (option) onToggle(option.slugs);
    } else if (key.escape || input === 'q') onCancel();
  });

  const withBars: Columns = {
    name: Math.min(MAX_NAME, Math.max(...options.map((o) => o.label.length))),
    photos: String(total?.photos ?? 0).length,
    incomplete: total?.incomplete ? String(total.incomplete).length : 0,
    hidden: String(total?.hidden ?? 0).length,
    bar: true,
  };
  const widest = (c: Columns): number =>
    Math.max(...options.map((o) => rowWidth(o, c)));
  const columns: Columns = {
    ...withBars,
    bar: width === undefined || widest(withBars) + FRAME_WIDTH <= width,
  };
  const contentWidth = Math.max(SUBTITLE.length, widest(columns));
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
      <Text dimColor>{SUBTITLE}</Text>
      <Text> </Text>
      {options.slice(0, all).map((o, i) => (
        <Row
          key={o.slugs.join(',')}
          option={o}
          selected={i === selected}
          columns={columns}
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
        <Row option={allOption} selected={selected === all} columns={columns} />
      ) : null}
      <Text> </Text>
      {status ? (
        <>
          {/* Wraps within the rows' width: the box never grows for it. */}
          {status
            .split('\n')
            .flatMap((part) => wrapWords(part, contentWidth))
            .map((line, i) => (
              <Text key={i}>{line}</Text>
            ))}
          <Text> </Text>
        </>
      ) : null}
      <KeyBar context={showToggleKey ? 'pickerToggle' : 'picker'} />
    </Box>
  );
}
