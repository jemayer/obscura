import { Box, Text } from 'ink';
import type { SidecarEditTarget } from '../sidecar-edit.js';
import { shortenMiddle } from './shorten.js';

export type PhotoMark = 'complete' | 'missing' | 'pending';

export interface PhotoListProps {
  readonly targets: readonly SidecarEditTarget[];
  readonly selected: number;
  readonly marks: readonly PhotoMark[];
  /** Rows available for the list itself. */
  readonly height: number;
  readonly filterLabel: string;
  /** Photos in the session, before filtering; shown next to the filter. */
  readonly total?: number;
  readonly focused: boolean;
  readonly width?: number;
  /** File names instead of titles (the `n` key). */
  readonly showFilenames?: boolean;
}

type Row =
  | { readonly kind: 'heading'; readonly text: string }
  | { readonly kind: 'photo'; readonly index: number };

function rowsFor(targets: readonly SidecarEditTarget[]): readonly Row[] {
  const galleries = new Set(targets.map((t) => t.gallerySlug));
  const rows: Row[] = [];
  let gallery: string | undefined;
  for (const [index, t] of targets.entries()) {
    if (galleries.size > 1 && t.gallerySlug !== gallery) {
      gallery = t.gallerySlug;
      rows.push({ kind: 'heading', text: gallery });
    }
    rows.push({ kind: 'photo', index });
  }
  return rows;
}

const MARK: Record<PhotoMark, string> = {
  complete: '✓',
  missing: '·',
  pending: '·',
};

/** The photos being edited, with a status mark each. */
export function PhotoList({
  targets,
  selected,
  marks,
  height,
  filterLabel,
  total,
  focused,
  width = 30,
  showFilenames = false,
}: PhotoListProps): React.JSX.Element {
  const rows = rowsFor(targets);
  const visible = Math.max(1, height);
  const selectedRow = rows.findIndex(
    (r) => r.kind === 'photo' && r.index === selected,
  );
  const start = Math.max(
    0,
    Math.min(selectedRow - Math.floor(visible / 2), rows.length - visible),
  );

  return (
    <Box
      flexDirection="column"
      width={width}
      borderStyle="round"
      borderColor={focused ? 'cyan' : 'gray'}
    >
      <Box flexDirection="column" height={visible}>
        {rows.slice(start, start + visible).map((row) => {
          if (row.kind === 'heading') {
            return (
              <Text key={`h-${row.text}`} bold dimColor wrap="truncate">
                {row.text}
              </Text>
            );
          }
          const t = targets[row.index];
          const mark = marks[row.index] ?? 'missing';
          const labelWidth = Math.max(
            1,
            width - 4 - (mark === 'pending' ? 2 : 0),
          );
          const label = showFilenames
            ? shortenMiddle(t?.filename ?? '', labelWidth)
            : t?.currentValues.title || t?.filename || '';
          const isSelected = row.index === selected;
          return (
            <Box key={t?.sidecarPath ?? String(row.index)}>
              <Text
                {...(mark === 'complete'
                  ? { color: 'green' }
                  : { dimColor: true })}
              >
                {MARK[mark]}{' '}
              </Text>
              {/* Exact width: inside the border, minus mark and ●. */}
              <Box width={labelWidth} flexShrink={0}>
                <Text inverse={isSelected} wrap="truncate">
                  {label}
                </Text>
              </Box>
              {mark === 'pending' ? <Text color="yellow"> ●</Text> : null}
            </Box>
          );
        })}
      </Box>
      <Box justifyContent="space-between">
        <Text dimColor wrap="truncate">
          {filterLabel}
        </Text>
        {total === undefined ? null : (
          <Box flexShrink={0} marginLeft={1}>
            <Text dimColor>
              {targets.length === total
                ? String(total)
                : `${String(targets.length)} of ${String(total)}`}
            </Text>
          </Box>
        )}
      </Box>
    </Box>
  );
}
