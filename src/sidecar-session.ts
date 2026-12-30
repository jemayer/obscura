import { basename } from 'node:path';
import type {
  SidecarEditTarget,
  SidecarEdits,
  SidecarSnapshot,
} from './sidecar-edit.js';
import type { SidecarField } from './sidecar-values.js';

/**
 * Editing session shared by both sidecar editors: which photos are being
 * edited, what has been typed but not saved yet, and how to undo saves.
 * Plain functions over immutable state; writing goes through `WriteFn`.
 */

export interface FieldValues {
  readonly title: string;
  readonly location: string;
  readonly caption: string;
  readonly tags: readonly string[];
  /** Empty when the sidecar names none, see photographerFallback. */
  readonly photographer: string;
  readonly license: string | undefined;
  /** False for a hidden photo (`listed: false`). */
  readonly listed: boolean;
}

export interface UndoEntry {
  readonly index: number;
  /** The values the save replaced; `license: null` means there was none. */
  readonly previous: SidecarEdits;
}

export interface SessionState {
  /** `currentValues` is what the sidecar file holds now. */
  readonly targets: readonly SidecarEditTarget[];
  /** Field values when the session started. */
  readonly original: readonly FieldValues[];
  readonly pending: ReadonlyMap<number, SidecarEdits>;
  readonly undo: readonly UndoEntry[];
}

export type WriteFn = (
  sidecarPath: string,
  edits: SidecarEdits,
) => Promise<void>;

type Field = keyof FieldValues;
const FIELDS: readonly Field[] = [
  'title',
  'location',
  'caption',
  'tags',
  'photographer',
  'license',
  'listed',
];

function valuesOf(snapshot: SidecarSnapshot): FieldValues {
  return {
    title: snapshot.title,
    location: snapshot.location,
    caption: snapshot.caption,
    tags: snapshot.tags,
    photographer: snapshot.photographer ?? '',
    license: snapshot.license,
    listed: snapshot.listed !== false,
  };
}

function sameValue(
  a: FieldValues[Field] | null,
  b: FieldValues[Field] | null,
): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => x === b[i]);
  }
  return (a ?? undefined) === (b ?? undefined);
}

function targetAt(state: SessionState, index: number): SidecarEditTarget {
  const t = state.targets[index];
  if (!t) throw new RangeError(`No photo at index ${String(index)}`);
  return t;
}

function withEdits(values: FieldValues, edits: SidecarEdits): FieldValues {
  return {
    title: edits.title ?? values.title,
    location: edits.location ?? values.location,
    caption: edits.caption ?? values.caption,
    tags: edits.tags ?? values.tags,
    photographer: edits.photographer ?? values.photographer,
    license:
      edits.license === null ? undefined : (edits.license ?? values.license),
    listed: edits.listed ?? values.listed,
  };
}

type MutableEdits = { -readonly [K in keyof SidecarEdits]: SidecarEdits[K] };

/**
 * Only the keys of `edits` whose value differs from `values`. A listed edit
 * always counts when the file holds a value the build can't read.
 */
function changedEdits(
  values: FieldValues,
  edits: SidecarEdits,
  listedUnreadable = false,
): SidecarEdits {
  const result: MutableEdits = {};
  const { title, location, caption, tags, photographer, license, listed } =
    edits;
  if (title !== undefined && title !== values.title) result.title = title;
  if (location !== undefined && location !== values.location) {
    result.location = location;
  }
  if (caption !== undefined && caption !== values.caption) {
    result.caption = caption;
  }
  if (tags !== undefined && !sameValue(tags, values.tags)) result.tags = tags;
  if (photographer !== undefined && photographer !== values.photographer) {
    result.photographer = photographer;
  }
  if (license !== undefined && !sameValue(license, values.license)) {
    result.license = license;
  }
  if (listed !== undefined && (listed !== values.listed || listedUnreadable)) {
    result.listed = listed;
  }
  return result;
}

/** The values `edits` would overwrite, in a form that writes them back. */
function previousFor(values: FieldValues, edits: SidecarEdits): SidecarEdits {
  const result: MutableEdits = {};
  if (edits.title !== undefined) result.title = values.title;
  if (edits.location !== undefined) result.location = values.location;
  if (edits.caption !== undefined) result.caption = values.caption;
  if (edits.tags !== undefined) result.tags = values.tags;
  if (edits.photographer !== undefined) {
    result.photographer = values.photographer;
  }
  if (edits.license !== undefined) result.license = values.license ?? null;
  if (edits.listed !== undefined) result.listed = values.listed;
  return result;
}

function withSaved(
  state: SessionState,
  index: number,
  edits: SidecarEdits,
): readonly SidecarEditTarget[] {
  return state.targets.map((t, i) => {
    if (i !== index) return t;
    const next = withEdits(valuesOf(t.currentValues), edits);
    const rest = { ...t.currentValues };
    delete rest.photographer;
    delete rest.license;
    delete rest.listed;
    if (edits.listed !== undefined) delete rest.listedUnreadable;
    return {
      ...t,
      currentValues: {
        ...rest,
        title: next.title,
        location: next.location,
        caption: next.caption,
        tags: next.tags,
        ...(next.photographer.trim() !== ''
          ? { photographer: next.photographer }
          : {}),
        ...(next.license !== undefined ? { license: next.license } : {}),
        ...(next.listed ? {} : { listed: false as const }),
      },
    };
  });
}

function withoutPending(
  pending: ReadonlyMap<number, SidecarEdits>,
  index: number,
): ReadonlyMap<number, SidecarEdits> {
  const next = new Map(pending);
  next.delete(index);
  return next;
}

export function createSession(
  targets: readonly SidecarEditTarget[],
): SessionState {
  return {
    targets,
    original: targets.map((t) => valuesOf(t.currentValues)),
    pending: new Map(),
    undo: [],
  };
}

/** Saved values with any unsaved edits on top. */
export function fieldValues(state: SessionState, index: number): FieldValues {
  const saved = valuesOf(targetAt(state, index).currentValues);
  const pending = state.pending.get(index);
  return pending ? withEdits(saved, pending) : saved;
}

/** Fields the editor can't read, so it must not change them (ADR-023). */
export function blockedFields(
  state: SessionState,
  index: number,
): ReadonlySet<SidecarField | 'listed'> {
  const { unreadable = [], problem } = targetAt(state, index).currentValues;
  if (problem !== undefined) return new Set(FIELDS);
  return new Set(unreadable.map(({ field }) => field));
}

/** What both editors show instead of an empty photographer: who applies. */
export function photographerFallback(defaultPhotographer = ''): string {
  return defaultPhotographer === ''
    ? 'from EXIF, if any'
    : `from EXIF, or site default (${defaultPhotographer})`;
}

/** What both editors show for a blocked field, after what they could read. */
export function blockedHint(value: string): string {
  const hint = "can't be read, fix it in the file";
  return value === '' ? hint : `${value} · ${hint}`;
}

/** What both editors say when someone tries to change a blocked field. */
export function blockedText(field: string, sidecarPath: string): string {
  return `Can't change ${field} here: fix it in ${basename(sidecarPath)}`;
}

/** Merges `edits` into the photo's unsaved edits, except for blocked fields. */
export function setPending(
  state: SessionState,
  index: number,
  edits: SidecarEdits,
): SessionState {
  const blocked: ReadonlySet<string> = blockedFields(state, index);
  const allowed: SidecarEdits = Object.fromEntries(
    Object.entries(edits).filter(([field]) => !blocked.has(field)),
  );
  const pending = new Map(state.pending);
  pending.set(index, { ...(state.pending.get(index) ?? {}), ...allowed });
  return { ...state, pending };
}

export function discardPending(
  state: SessionState,
  index: number,
): SessionState {
  return { ...state, pending: withoutPending(state.pending, index) };
}

export function hasPending(state: SessionState, index: number): boolean {
  const pending = state.pending.get(index);
  if (!pending) return false;
  const current = targetAt(state, index).currentValues;
  const unreadable = current.listedUnreadable !== undefined;
  return (
    Object.keys(changedEdits(valuesOf(current), pending, unreadable)).length > 0
  );
}

/**
 * Writes the photo's unsaved edits that actually change something, and
 * records what they replaced for undo. Nothing to change: no write.
 */
export async function saveEdits(
  state: SessionState,
  index: number,
  write: WriteFn,
): Promise<SessionState> {
  const pending = state.pending.get(index);
  const cleared = withoutPending(state.pending, index);
  if (!pending) return state;
  const target = targetAt(state, index);
  const saved = valuesOf(target.currentValues);
  const edits = changedEdits(
    saved,
    pending,
    target.currentValues.listedUnreadable !== undefined,
  );
  if (Object.keys(edits).length === 0) return { ...state, pending: cleared };

  await write(target.sidecarPath, edits);
  return {
    targets: withSaved(state, index, edits),
    original: state.original,
    pending: cleared,
    undo: [...state.undo, { index, previous: previousFor(saved, edits) }],
  };
}

/**
 * Undoes the last save. Unsaved edits on that photo are dropped first,
 * without writing anything; the save stays on the stack.
 */
export async function undoLast(
  state: SessionState,
  write: WriteFn,
): Promise<{ readonly state: SessionState; readonly index: number } | null> {
  const entry = state.undo.at(-1);
  if (!entry) return null;
  if (hasPending(state, entry.index)) {
    return { state: discardPending(state, entry.index), index: entry.index };
  }
  await write(targetAt(state, entry.index).sidecarPath, entry.previous);
  return {
    state: {
      targets: withSaved(state, entry.index, entry.previous),
      original: state.original,
      pending: withoutPending(state.pending, entry.index),
      undo: state.undo.slice(0, -1),
    },
    index: entry.index,
  };
}

/** True if any sidecar differs from how the session found it. */
export function hasNetChanges(state: SessionState): boolean {
  return state.targets.some((t, i) => {
    const original = state.original[i];
    if (!original) return false;
    const now = valuesOf(t.currentValues);
    return FIELDS.some((f) => !sameValue(now[f], original[f]));
  });
}

/** Title, location, caption and at least one tag are filled in. */
export function isComplete(values: FieldValues): boolean {
  return (
    values.title !== '' &&
    values.location !== '' &&
    values.caption !== '' &&
    values.tags.length > 0
  );
}
