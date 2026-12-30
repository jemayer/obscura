import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Text, render, useApp, useInput, useWindowSize } from 'ink';
import { buildContextLine, type SidecarEditTarget } from '../sidecar-edit.js';
import {
  blockedFields,
  blockedText,
  createSession,
  discardPending,
  fieldValues,
  hasNetChanges,
  hasPending,
  isComplete,
  photographerFallback,
  saveEdits,
  setPending,
  undoLast,
  type SessionState,
  type WriteFn,
} from '../sidecar-session.js';
import { slugify, slugifyLocation } from '../slugs.js';
import { canonicalSpelling, poolsFromTargets } from '../suggestions.js';
import {
  MIN_COLUMNS,
  MIN_ROWS,
  type PreviewKind,
} from '../terminal/capabilities.js';
import { KITTY_DELETE_ALL } from '../terminal/image.js';
import type { GalleryEntry } from '../types.js';
import { galleryToggledText, type GalleryToggle } from '../config-edit.js';
import type { Navigate } from './field-types.js';
import {
  FILTER_LABELS,
  SIDECAR_FILTERS,
  galleryCounts,
  matchesFilter,
  type SidecarFilter,
} from '../sidecar-filters.js';
import {
  SIDECAR_SORTS,
  SORT_LABELS,
  sortTargets,
  type SidecarSort,
} from '../sidecar-sort.js';
import { BlockedField } from './blocked-field.js';
import { GalleryPicker, statusLines } from './gallery-picker.js';
import {
  WarningsBlock,
  warningLines,
  warningSummary,
} from './warnings-block.js';
import { KeyBar, keyBarLines } from './key-bar.js';
import { errorText, type Message } from '../messages.js';
import { LicenseField } from './license-field.js';
import { ListedField } from './listed-field.js';
import { PhotoList, listWidth, type PhotoMark } from './photo-list.js';
import { Preview } from './preview.js';
import { TagField } from './tag-field.js';
import { MAX_LINES, TextField } from './text-field.js';

export interface SidecarAppProps {
  readonly galleries: readonly GalleryEntry[];
  /** Galleries from `--gallery`; empty = ask when there are several. */
  readonly preselected?: readonly string[];
  readonly initialFilter: SidecarFilter;
  /** Default: by file name. */
  readonly initialSort?: SidecarSort;
  readonly loadTargets: (
    slugs: readonly string[],
  ) => Promise<readonly SidecarEditTarget[]>;
  /** Every gallery's photos, scanned at start: the suggestion pool. */
  readonly allTargets: readonly SidecarEditTarget[];
  readonly defaultLicense: string;
  readonly defaultPhotographer?: string | undefined;
  readonly preview: PreviewKind;
  readonly cellRatio: number;
  readonly write: WriteFn;
  /** Writes escape sequences to the terminal outside Ink (images). */
  readonly writeRaw: (data: string) => void;
  /** h in the gallery question (obscura-qtes); absent: no toggling. */
  readonly galleryToggle?: GalleryToggle;
  /** Shown below the frame, like the build prints them (obscura-qtes). */
  readonly startupWarnings?: readonly Message[];
  readonly onExit: (result: EditorResult) => void;
}

/** A gallery whose `listed` the session changed, net of toggling back. */
export interface GalleryChange {
  readonly title: string;
  readonly listed: boolean;
}

/** A sidecar whose changes could not be written. */
export interface SaveFailure {
  readonly filename: string;
  readonly message: string;
}

/** How an editor session ended. */
export interface EditorResult {
  /** Any sidecar written, net of undo, in any gallery opened. */
  readonly changed: boolean;
  /** Sidecars still unsaved at the end, because writing them failed. */
  readonly failed: readonly SaveFailure[];
  /** Galleries unlisted or listed again; only with a gallery toggle. */
  readonly galleries?: readonly GalleryChange[];
}

/** The state of each slug's first entry, as setGalleryListed changes it. */
export function listedBySlug(
  galleries: readonly GalleryEntry[],
): ReadonlyMap<string, boolean> {
  const map = new Map<string, boolean>();
  for (const g of galleries) if (!map.has(g.slug)) map.set(g.slug, g.listed);
  return map;
}

/** Net changes between two states, in gallery order. */
export function galleryChanges(
  galleries: readonly GalleryEntry[],
  before: ReadonlyMap<string, boolean>,
): readonly GalleryChange[] {
  const now = listedBySlug(galleries);
  const seen = new Set<string>();
  return galleries.flatMap((g) => {
    if (seen.has(g.slug)) return [];
    seen.add(g.slug);
    const listed = now.get(g.slug);
    return listed === undefined || listed === before.get(g.slug)
      ? []
      : [{ title: g.title, listed }];
  });
}

type Focus =
  | 'list'
  | 'title'
  | 'location'
  | 'caption'
  | 'tags'
  | 'photographer'
  | 'license'
  | 'listed';
const FIELD_ORDER: readonly Focus[] = [
  'title',
  'location',
  'caption',
  'tags',
  'photographer',
  'license',
  'listed',
];

type Filter = SidecarFilter;

/** Rows under the preview: EXIF line, fields, suggestions, hint, status. */
const FIELDS_RESERVE = 18;

/** The preview never gets smaller than this. */
const MIN_PREVIEW_ROWS = 3;

/** The status takes up to two lines (obscura-qtes), always both rows. */
const STATUS_LINES = 2;

function visibleOrder(
  state: SessionState,
  filter: Filter,
  sort: SidecarSort,
): readonly number[] {
  return sortTargets(
    state.targets,
    state.targets.flatMap((_, i) =>
      matchesFilter(fieldValues(state, i), filter) ? [i] : [],
    ),
    sort,
  );
}

/** Full-screen sidecar editor (obscura-lt6v, ADR-021). */
export function SidecarApp(props: SidecarAppProps): React.JSX.Element {
  const {
    galleries,
    preselected = [],
    initialFilter,
    initialSort = 'name',
    loadTargets,
    allTargets,
    defaultLicense,
    defaultPhotographer,
    preview,
    cellRatio,
    write,
    writeRaw,
    galleryToggle,
    onExit,
  } = props;
  const { exit } = useApp();

  // -- Galleries: unlisting from the gallery question (obscura-qtes) --
  const [galleryList, setGalleryList] = useState(galleries);
  const galleriesRef = useRef(galleries);
  const listedAtStart = useRef(listedBySlug(galleries));
  const toggles = useRef<Promise<void>>(Promise.resolve());
  const warnings = props.startupWarnings ?? [];
  const [pickerStatus, setPickerStatus] = useState('');

  const toggleGallery = (slugs: readonly string[]): void => {
    if (!galleryToggle) return;
    if (galleryToggle.blocked !== undefined) {
      setPickerStatus(galleryToggle.blocked);
      return;
    }
    const [slug] = slugs;
    if (slugs.length !== 1 || slug === undefined) {
      setPickerStatus('Choose one gallery to hide or show it.');
      return;
    }
    // Queued, so quick presses each see the state the one before wrote.
    toggles.current = toggles.current.then(async () => {
      const entry = galleriesRef.current.find((g) => g.slug === slug);
      if (!entry) return;
      const listed = !entry.listed;
      try {
        const result = await galleryToggle.setListed(slug, listed);
        const next = galleriesRef.current.map((g) =>
          g.slug === slug ? { ...g, listed } : g,
        );
        galleriesRef.current = next;
        setGalleryList(next);
        setPickerStatus(galleryToggledText(entry.title, listed, result));
      } catch (error: unknown) {
        setPickerStatus(
          `Could not change galleries.yaml:\n${errorText(error)}`,
        );
      }
    });
  };
  const { columns, rows } = useWindowSize();

  const needsPicker = preselected.length === 0 && galleries.length > 1;
  const [phase, setPhase] = useState<'pick' | 'loading' | 'edit'>(
    needsPicker ? 'pick' : 'loading',
  );
  const [chosen, setChosen] = useState<readonly string[]>(
    preselected.length > 0 ? preselected : galleries.map((g) => g.slug),
  );

  // The session lives in a ref as well, so queued saves always work on the
  // latest state; the React state only triggers redraws.
  const sessionRef = useRef<SessionState | null>(null);
  const [session, setSessionState] = useState<SessionState | null>(null);
  const setSession = (next: SessionState): void => {
    sessionRef.current = next;
    setSessionState(next);
  };
  const queue = useRef<Promise<void>>(Promise.resolve());
  const quitting = useRef(false);
  // Survive switching galleries with g: whether an earlier session changed
  // anything, and the saved values of its photos (for suggestions).
  const changedBefore = useRef(false);
  const known = useRef(new Map<string, SidecarEditTarget>());
  // Failed saves by sidecar path, cleared when a later save succeeds.
  const failures = useRef(new Map<string, SaveFailure>());

  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [sort, setSort] = useState<SidecarSort>(initialSort);
  // File names instead of titles in the list, for this session
  const [showFilenames, setShowFilenames] = useState(false);
  const [order, setOrder] = useState<readonly number[]>([]);
  const [cursor, setCursor] = useState(0);
  const [focus, setFocus] = useState<Focus>('list');
  const [status, setStatus] = useState('');

  const enqueue = (job: () => Promise<void>): Promise<void> => {
    queue.current = queue.current.then(job).catch((error: unknown) => {
      setStatus(`Could not save: ${errorText(error)}`);
    });
    return queue.current;
  };

  // -- Loading the chosen galleries --
  useEffect(() => {
    if (phase !== 'loading') return;
    let live = true;
    loadTargets(chosen).then(
      (targets) => {
        if (!live) return;
        const previous = sessionRef.current;
        if (previous) {
          changedBefore.current ||= hasNetChanges(previous);
          for (const t of previous.targets) known.current.set(t.sidecarPath, t);
        }
        const next = createSession(targets);
        setSession(next);
        setOrder(visibleOrder(next, filter, sort));
        setCursor(0);
        setFocus('list');
        setPhase('edit');
      },
      (error: unknown) => {
        // Unmount cleanly (terminal restored); the flow reports the error.
        if (live)
          exit(error instanceof Error ? error : new Error(String(error)));
      },
    );
    return () => {
      live = false;
    };
    // `filter` is read once, when the galleries load.
  }, [phase, chosen, loadTargets]);

  // Every photo with its latest saved values, for suggestions and counts.
  const everyTarget = useMemo(() => {
    const inSession = new Set(session?.targets.map((t) => t.sidecarPath));
    const others = allTargets
      .filter((t) => !inSession.has(t.sidecarPath))
      .map((t) => known.current.get(t.sidecarPath) ?? t);
    return [...others, ...(session?.targets ?? [])];
  }, [allTargets, session?.targets]);
  const pools = useMemo(() => poolsFromTargets(everyTarget), [everyTarget]);

  const current = order[cursor];
  const previousIndex = cursor > 0 ? order[cursor - 1] : undefined;

  /** Saves the photo's unsaved edits (in the existing location spelling). */
  const saveIndex = (index: number | undefined): Promise<void> =>
    enqueue(async () => {
      const before = sessionRef.current;
      if (index === undefined || !before || !hasPending(before, index)) return;
      let state = before;
      const location = state.pending.get(index)?.location;
      if (location !== undefined && location !== '') {
        const spelling = canonicalSpelling(
          pools.locations,
          location,
          slugifyLocation,
        );
        if (spelling !== location) {
          state = setPending(state, index, { location: spelling });
          setStatus(`Using the existing spelling “${spelling}”`);
        }
      }
      const target = state.targets[index];
      if (!target) return;
      let next: SessionState;
      try {
        next = await saveEdits(state, index, write);
      } catch (error: unknown) {
        const message = errorText(error);
        failures.current.set(target.sidecarPath, {
          filename: target.filename,
          message,
        });
        setStatus(`Could not save ${target.filename}: ${message}`);
        return;
      }
      failures.current.delete(target.sidecarPath);
      // Keep edits made on other photos while the file was being written.
      const latest = sessionRef.current ?? next;
      const pending = new Map(latest.pending);
      if (latest.pending.get(index) === before.pending.get(index)) {
        pending.delete(index);
      }
      setSession({ ...next, pending });
      if (next.undo.length > state.undo.length) {
        const name = next.targets[index]?.filename ?? '';
        setStatus((s) =>
          s.startsWith('Using') ? `${s} · Saved ${name}` : `Saved ${name}`,
        );
      }
    });

  const move = (to: number): void => {
    if (order.length === 0) return;
    const next = Math.max(0, Math.min(order.length - 1, to));
    if (next === cursor) return;
    setStatus('');
    void saveIndex(current);
    setCursor(next);
  };

  const quit = (): void => {
    if (quitting.current) return;
    quitting.current = true;
    void saveIndex(current)
      .then(() => {
        // Retry photos whose earlier save failed.
        const state = sessionRef.current;
        const pending = state ? [...state.pending.keys()] : [];
        return Promise.all(pending.map((i) => saveIndex(i)));
      })
      .then(() => queue.current)
      // A gallery toggle still being written belongs in the result too.
      .then(() => toggles.current)
      .then(() => {
        if (preview === 'kitty') writeRaw(KITTY_DELETE_ALL);
        const state = sessionRef.current;
        onExit({
          changed:
            changedBefore.current || (state ? hasNetChanges(state) : false),
          failed: [...failures.current.values()],
          ...(galleryToggle
            ? {
                galleries: galleryChanges(
                  galleriesRef.current,
                  listedAtStart.current,
                ),
              }
            : {}),
        });
        exit();
      });
  };

  const undo = (): void => {
    void enqueue(async () => {
      const state = sessionRef.current;
      if (!state) return;
      if (current !== undefined && hasPending(state, current)) {
        const target = state.targets[current];
        if (target) failures.current.delete(target.sidecarPath);
        setSession(discardPending(state, current));
        setStatus('Dropped unsaved changes');
        return;
      }
      const result = await undoLast(state, write);
      if (!result) {
        setStatus('Nothing to undo');
        return;
      }
      setSession(result.state);
      let at = order.indexOf(result.index);
      if (at < 0) {
        const nextOrder = sortTargets(
          result.state.targets,
          [...order, result.index],
          sort,
        );
        setOrder(nextOrder);
        at = nextOrder.indexOf(result.index);
      }
      setCursor(at);
      setStatus(
        `Undid the change to ${result.state.targets[result.index]?.filename ?? ''}`,
      );
    });
  };

  const copyPrevious = (): void => {
    const state = sessionRef.current;
    if (!state || current === undefined || previousIndex === undefined) return;
    const prev = fieldValues(state, previousIndex);
    // A field that can't be read on either photo stays as it is.
    const blocked = new Set([
      ...blockedFields(state, previousIndex),
      ...blockedFields(state, current),
    ]);
    const fields = ['location', 'tags'] as const;
    const copied = fields.filter((f) => !blocked.has(f));
    const left = fields.filter((f) => blocked.has(f)).join(' and ');
    if (copied.length === 0) {
      setStatus(`Nothing copied: ${left} can't be read`);
      return;
    }
    setSession(
      setPending(state, current, {
        ...(blocked.has('location') ? {} : { location: prev.location }),
        ...(blocked.has('tags') ? {} : { tags: prev.tags }),
      }),
    );
    setStatus(
      `Copied ${copied.join(' and ')} from the previous photo` +
        (left === '' ? '' : ` (${left} can't be read)`),
    );
  };

  /** `h`: hide or show the current photo, saved like any field edit. */
  const toggleListed = (): void => {
    const state = sessionRef.current;
    if (!state || current === undefined) return;
    if (blockedFields(state, current).has('listed')) {
      const path = state.targets[current]?.sidecarPath ?? '';
      setStatus(blockedText('listed', path));
      return;
    }
    const listed = !fieldValues(state, current).listed;
    setSession(setPending(state, current, { listed }));
    const name = state.targets[current]?.filename ?? '';
    setStatus(listed ? `Showing ${name} again` : `Hid ${name}`);
  };

  const cycleFilter = (): void => {
    void saveIndex(current).then(() => {
      const state = sessionRef.current;
      if (!state) return;
      const next =
        SIDECAR_FILTERS[
          (SIDECAR_FILTERS.indexOf(filter) + 1) % SIDECAR_FILTERS.length
        ] ?? 'all';
      setFilter(next);
      setOrder(visibleOrder(state, next, sort));
      setCursor(0);
    });
  };

  /** Next order; the cursor stays on the same photo. */
  const cycleSort = (): void => {
    void saveIndex(current).then(() => {
      const state = sessionRef.current;
      if (!state) return;
      const next =
        SIDECAR_SORTS[
          (SIDECAR_SORTS.indexOf(sort) + 1) % SIDECAR_SORTS.length
        ] ?? 'name';
      const nextOrder = visibleOrder(state, filter, next);
      setSort(next);
      setOrder(nextOrder);
      setCursor(
        current === undefined ? 0 : Math.max(0, nextOrder.indexOf(current)),
      );
    });
  };

  const edit = (edits: Parameters<typeof setPending>[2]): void => {
    const state = sessionRef.current;
    if (!state || current === undefined) return;
    setSession(setPending(state, current, edits));
  };

  const navigate = (to: Navigate): void => {
    if (to === 'exit') {
      setFocus('list');
      return;
    }
    // The focus stays on the same field of the other photo.
    if (to === 'previous-photo' || to === 'next-photo') {
      move(cursor + (to === 'next-photo' ? 1 : -1));
      return;
    }
    const i = FIELD_ORDER.indexOf(focus);
    if (to === 'previous') {
      setFocus(i <= 0 ? 'list' : (FIELD_ORDER[i - 1] ?? 'list'));
    } else {
      setFocus(FIELD_ORDER[(i + 1) % FIELD_ORDER.length] ?? 'title');
    }
  };

  // Ctrl+C always saves and quits, wherever the focus is.
  useInput((input, key) => {
    if (key.ctrl && input === 'c') quit();
  });

  useInput(
    (input, key) => {
      if (key.upArrow) move(cursor - 1);
      else if (key.downArrow) move(cursor + 1);
      else if (key.pageUp) move(cursor - 10);
      else if (key.pageDown) move(cursor + 10);
      else if (key.home) move(0);
      else if (key.end) move(order.length - 1);
      else if (key.tab || key.return) {
        if (current !== undefined) setFocus('title');
      } else if (input === 'u') undo();
      else if (input === 'p') copyPrevious();
      else if (input === 'h') toggleListed();
      else if (input === 'f') cycleFilter();
      else if (input === 's') cycleSort();
      else if (input === 'n') setShowFilenames((shown) => !shown);
      else if (input === 'g') {
        void saveIndex(current).then(() => {
          setPhase('pick');
        });
      } else if (input === 'q' || key.escape) quit();
    },
    { isActive: phase === 'edit' && focus === 'list' },
  );

  // -- Screens --
  // Start-up warnings below the frame, in the rows beyond the minimum
  // height; the frame gives them up. No room: the status line counts them.
  const shownWarnings = warningLines(
    warnings,
    columns,
    Math.max(0, rows - MIN_ROWS - 1),
  );
  const warningRows = shownWarnings.length > 0 ? shownWarnings.length + 1 : 0;
  const frameRows = rows - warningRows;
  const warningNote =
    warnings.length > 0 && shownWarnings.length === 0
      ? warningSummary(warnings.length)
      : undefined;
  const warningsBlock =
    warningRows > 0 ? <WarningsBlock lines={shownWarnings} /> : null;

  // -- Screens --
  if (columns < MIN_COLUMNS || rows < MIN_ROWS) {
    return (
      <Box flexDirection="column" padding={1}>
        <Text>
          The terminal is too small for the editor (needs {MIN_COLUMNS}×
          {MIN_ROWS}, now {String(columns)}×{String(rows)}).
        </Text>
        <Text dimColor>
          Enlarge the window, or run npm run sidecar -- --plain. Ctrl+C quits.
        </Text>
      </Box>
    );
  }

  if (phase === 'pick') {
    return (
      <Box flexDirection="column" width={columns} height={rows}>
        <Box
          width={columns}
          height={frameRows}
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
        >
          <GalleryPicker
            galleries={galleryList}
            counts={galleryCounts(everyTarget)}
            width={columns}
            {...(galleryToggle
              ? {
                  onToggle: toggleGallery,
                  showToggleKey: galleryToggle.blocked === undefined,
                }
              : {})}
            status={pickerStatus === '' ? (warningNote ?? '') : pickerStatus}
            onPick={(slugs) => {
              setChosen(slugs);
              setPhase('loading');
            }}
            onCancel={quit}
          />
        </Box>
        {warningsBlock}
      </Box>
    );
  }

  if (phase === 'loading' || !session) {
    return <Text dimColor> Loading photos…</Text>;
  }

  const listColumns = listWidth(columns);
  const rightWidth = columns - listColumns;
  // The same room for the key bar in every context, so the preview keeps
  // its size when you move into a field.
  const keyRows = Math.max(
    ...(['list', 'field', 'tags'] as const).map(
      (c) => keyBarLines(c, columns).length,
    ),
  );
  const bodyRows = frameRows - 1 - keyRows;
  const previewBox = {
    cols: Math.max(10, rightWidth - 2),
    rows: Math.max(MIN_PREVIEW_ROWS, bodyRows - 2 - FIELDS_RESERVE),
  };
  // In a short window, suggestions need the rows of a long caption.
  const captionLines =
    (focus === 'location' || focus === 'tags' || focus === 'photographer') &&
    bodyRows < FIELDS_RESERVE + MIN_PREVIEW_ROWS + 2
      ? 1
      : MAX_LINES;
  const target = current !== undefined ? session.targets[current] : undefined;
  const values =
    current !== undefined ? fieldValues(session, current) : undefined;
  const blocked =
    current !== undefined ? blockedFields(session, current) : new Set();
  const blockedField = (
    field: Exclude<Focus, 'list'>,
    label: string,
    value: string,
  ): React.JSX.Element => (
    <BlockedField
      label={label}
      value={value}
      focused={focus === field}
      onAttempt={() => {
        setStatus(blockedText(field, target?.sidecarPath ?? ''));
      }}
      onNavigate={navigate}
    />
  );
  const previous =
    previousIndex !== undefined
      ? fieldValues(session, previousIndex)
      : undefined;
  const marks: PhotoMark[] = session.targets.map((_, i) => {
    if (hasPending(session, i)) return 'pending';
    return isComplete(fieldValues(session, i)) ? 'complete' : 'missing';
  });
  const galleryLabel =
    chosen.length === 1
      ? (galleryList.find((g) => g.slug === chosen[0])?.title ?? chosen[0])
      : 'all galleries';
  // Right column minus the fields' left padding.
  const fieldWidth = rightWidth - 1;
  const locationHint =
    values && focus === 'location' && values.location !== ''
      ? canonicalSpelling(pools.locations, values.location, slugifyLocation)
      : undefined;

  return (
    <Box flexDirection="column" width={columns} height={rows}>
      <Box flexDirection="column" width={columns} height={frameRows}>
        <Box justifyContent="space-between">
          <Text bold color="magenta">
            {' '}
            obscura · sidecar
          </Text>
          <Text dimColor>
            {galleryLabel} · {order.length > 0 ? String(cursor + 1) : '0'} of{' '}
            {String(order.length)} · {SORT_LABELS[sort]} · undo:{' '}
            {String(session.undo.length)}{' '}
          </Text>
        </Box>
        <Box height={bodyRows}>
          <PhotoList
            targets={order.flatMap((i) => {
              const t = session.targets[i];
              return t ? [t] : [];
            })}
            selected={cursor}
            marks={order.map((i) => marks[i] ?? 'missing')}
            hidden={order.map((i) => !fieldValues(session, i).listed)}
            height={bodyRows - 3}
            filterLabel={FILTER_LABELS[filter]}
            total={session.targets.length}
            focused={focus === 'list'}
            width={listColumns}
            showFilenames={showFilenames}
          />
          <Box flexDirection="column" width={rightWidth}>
            {target && values ? (
              <>
                <Box borderStyle="round" borderColor="gray">
                  <Preview
                    photoPath={target.photoPath}
                    kind={preview}
                    box={previewBox}
                    cellRatio={cellRatio}
                    imageId={1000 + (current ?? 0)}
                    origin={{ x: listColumns + 1, y: 2 }}
                    writeRaw={writeRaw}
                  />
                </Box>
                <Text dimColor wrap="truncate">
                  {' '}
                  {target.filename} · {buildContextLine(target)}
                </Text>
                <Box flexDirection="column" paddingLeft={1}>
                  {blocked.has('title') ? (
                    blockedField('title', 'Title', values.title)
                  ) : (
                    <TextField
                      key={`title-${String(current)}`}
                      label="Title"
                      value={values.title}
                      focused={focus === 'title'}
                      onChange={(title) => {
                        edit({ title });
                      }}
                      onNavigate={navigate}
                      width={fieldWidth}
                    />
                  )}
                  {blocked.has('location') ? (
                    blockedField('location', 'Location', values.location)
                  ) : (
                    <TextField
                      key={`location-${String(current)}`}
                      label="Location"
                      value={values.location}
                      focused={focus === 'location'}
                      onChange={(location) => {
                        edit({ location });
                      }}
                      onNavigate={navigate}
                      width={fieldWidth}
                      suggestionPool={pools.locations}
                      slugify={slugifyLocation}
                      {...(previous ? { previous: previous.location } : {})}
                      {...(locationHint !== undefined &&
                      locationHint !== values.location
                        ? { hint: `will be saved as “${locationHint}”` }
                        : {})}
                    />
                  )}
                  {blocked.has('caption') ? (
                    blockedField('caption', 'Caption', values.caption)
                  ) : (
                    <TextField
                      key={`caption-${String(current)}`}
                      label="Caption"
                      value={values.caption}
                      focused={focus === 'caption'}
                      onChange={(caption) => {
                        edit({ caption });
                      }}
                      onNavigate={navigate}
                      width={fieldWidth}
                      multiline
                      maxLines={captionLines}
                    />
                  )}
                  {blocked.has('tags') ? (
                    blockedField('tags', 'Tags', values.tags.join(', '))
                  ) : (
                    <TagField
                      key={`tags-${String(current)}`}
                      tags={values.tags}
                      focused={focus === 'tags'}
                      pool={pools.tags}
                      onChange={(tags) => {
                        edit({ tags });
                      }}
                      onNavigate={navigate}
                    />
                  )}
                  {blocked.has('photographer') ? (
                    blockedField('photographer', 'Photo by', '')
                  ) : (
                    <TextField
                      key={`photographer-${String(current)}`}
                      label="Photo by"
                      value={values.photographer}
                      focused={focus === 'photographer'}
                      onChange={(photographer) => {
                        edit({ photographer });
                      }}
                      onNavigate={navigate}
                      width={fieldWidth}
                      placeholder={photographerFallback(defaultPhotographer)}
                      suggestionPool={pools.photographers}
                      slugify={slugify}
                      {...(previous ? { previous: previous.photographer } : {})}
                    />
                  )}
                  {blocked.has('license') ? (
                    blockedField('license', 'License', values.license ?? '')
                  ) : (
                    <LicenseField
                      key={`license-${String(current)}`}
                      value={values.license}
                      defaultLicense={defaultLicense}
                      focused={focus === 'license'}
                      onChange={(license) => {
                        edit({ license });
                      }}
                      onNavigate={navigate}
                    />
                  )}
                  {blocked.has('listed') ? (
                    blockedField('listed', 'Listed', '')
                  ) : (
                    <ListedField
                      key={`listed-${String(current)}`}
                      value={values.listed}
                      {...(target.currentValues.listedUnreadable ===
                        undefined ||
                      session.pending.get(current ?? -1)?.listed !== undefined
                        ? {}
                        : {
                            unreadable: target.currentValues.listedUnreadable,
                          })}
                      focused={focus === 'listed'}
                      onChange={(listed) => {
                        edit({ listed });
                      }}
                      onNavigate={navigate}
                    />
                  )}
                </Box>
              </>
            ) : (
              <Box padding={1}>
                <Text dimColor>
                  No photos match “{FILTER_LABELS[filter]}”. Press f for the
                  next filter, g for other galleries, q to quit.
                </Text>
              </Box>
            )}
            <Box flexGrow={1} />
            {Array.from({ length: STATUS_LINES }, (_, i) => (
              <Text key={i} color="green" wrap="truncate">
                {' '}
                {statusLines(
                  status === '' ? (warningNote ?? '') : status,
                  rightWidth - 2,
                  STATUS_LINES,
                )[i] ?? ''}
              </Text>
            ))}
          </Box>
        </Box>
        <Box height={keyRows} flexDirection="column">
          <KeyBar
            context={
              focus === 'list' ? 'list' : focus === 'tags' ? 'tags' : 'field'
            }
            width={columns}
          />
        </Box>
      </Box>
      {warningsBlock}
    </Box>
  );
}

/**
 * Runs the editor full-screen (alternate screen buffer) and resolves when it
 * quits, with whether any sidecar changed.
 */
export async function runSidecarApp(
  props: Omit<SidecarAppProps, 'onExit'>,
): Promise<EditorResult> {
  let result: EditorResult = { changed: false, failed: [] };
  const instance = render(
    <SidecarApp
      {...props}
      onExit={(r) => {
        result = r;
      }}
    />,
    { alternateScreen: true, exitOnCtrlC: false, patchConsole: false },
  );
  await instance.waitUntilExit();
  return result;
}
