import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, basename } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { isMap, parseDocument } from 'yaml';
import { isPhotoFile, sidecarPathForPhoto } from './sidecar.js';
import { tidyCamera, tidyLens } from './camera-names.js';
import { formatIsoDay } from './dates.js';
import {
  parseSidecar,
  type SidecarValues,
  type UnreadableValue,
} from './sidecar-values.js';
import { onlyKeysChanged, removeKey, setKey } from './yaml-edit.js';
import { errorText } from './messages.js';
import { fileProblem } from './yaml-errors.js';

export type EditableField = 'title' | 'location' | 'caption' | 'tags';

export interface SidecarSnapshot {
  readonly title: string;
  readonly location: string;
  readonly caption: string;
  readonly tags: readonly string[];
  readonly license?: string;
  /** `listed: false`: the photo is hidden (obscura-cgf1). */
  readonly listed?: false;
  /**
   * A `listed` the build can't read (`"false"`, empty, a number), as YAML
   * text; the photo is listed. Any change to listed replaces it.
   */
  readonly listedUnreadable?: string;
  readonly photographer?: string;
  readonly camera?: string;
  readonly date?: Date;
  readonly lens?: string;
  readonly focal_length?: number;
  readonly iso?: number;
  readonly aperture?: number;
  readonly shutter_speed?: string;
  /**
   * Fields holding something the editor can't show, such as tags that aren't
   * a list. It must not change them: saving would delete it (ADR-023).
   */
  readonly unreadable?: readonly UnreadableValue[];
  /**
   * Why the whole sidecar can't be read, such as a YAML error. The empty
   * values then say nothing about the photo and must not be used.
   */
  readonly problem?: string;
}

export interface SidecarEditTarget {
  readonly photoPath: string;
  readonly sidecarPath: string;
  readonly gallerySlug: string;
  readonly filename: string;
  readonly currentValues: SidecarSnapshot;
}

export interface SidecarEdits {
  readonly title?: string;
  readonly location?: string;
  readonly caption?: string;
  readonly tags?: readonly string[];
  /** Empty: the EXIF artist or the site default applies. */
  readonly photographer?: string;
  /** `null` removes the key, so the photo falls back to the site license. */
  readonly license?: string | null;
  /** `false` writes `listed: false`; `true` removes the key. */
  readonly listed?: boolean;
}

/** A value `parseListed` can't read, written the way YAML would show it. */
function unreadableText(value: unknown): string {
  return value === null ? '' : JSON.stringify(value);
}

/** What an empty sidecar says. */
const NO_VALUES: SidecarValues = {
  title: '',
  location: '',
  caption: '',
  tags: [],
  listed: true,
  listedValue: undefined,
  unreadable: [],
};

/** Throws when the sidecar can't be read, see parseSidecar. */
export function loadSidecarSnapshot(content: string): SidecarSnapshot {
  const { listed, listedValue, unreadable, ...values } = readValues(content);
  return {
    ...values,
    ...(listed === false ? { listed } : {}),
    ...(listed === 'invalid'
      ? { listedUnreadable: unreadableText(listedValue) }
      : {}),
    ...(unreadable.length > 0 ? { unreadable } : {}),
  };
}

export async function loadSidecarSnapshotFromFile(
  sidecarPath: string,
): Promise<SidecarSnapshot> {
  try {
    const content = await readFile(sidecarPath, 'utf-8');
    return loadSidecarSnapshot(content);
  } catch (error: unknown) {
    const empty = { title: '', location: '', caption: '', tags: [] };
    // No sidecar yet: a photo without any values
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return empty;
    }
    return { ...empty, problem: errorText(error) };
  }
}

export async function scanGallery(
  galleryDir: string,
  gallerySlug: string,
): Promise<readonly SidecarEditTarget[]> {
  let entries: string[];
  try {
    const dirEntries = await readdir(galleryDir);
    entries = dirEntries.filter(isPhotoFile).sort();
  } catch {
    return [];
  }

  const targets: SidecarEditTarget[] = [];
  for (const entry of entries) {
    const photoPath = resolve(galleryDir, entry);
    const sidecarPath = sidecarPathForPhoto(photoPath);
    const currentValues = await loadSidecarSnapshotFromFile(sidecarPath);
    targets.push({
      photoPath,
      sidecarPath,
      gallerySlug,
      filename: basename(entry),
      currentValues,
    });
  }
  return targets;
}

/** The sidecar's values; a YAML error as one line that names its place. */
function readValues(content: string): SidecarValues {
  try {
    return parseSidecar(content) ?? NO_VALUES;
  } catch (error: unknown) {
    const { line, reason } = fileProblem(error);
    throw new Error(
      line === undefined
        ? reason
        : `YAML error in line ${String(line)}: ${reason}`,
      { cause: error },
    );
  }
}

/** The values as the editor shows them, to compare two states of a file. */
function shownValues(values: SidecarValues, edits: SidecarEdits): unknown {
  const { license, photographer, tags, ...rest } = edits;
  // Like the reader: an empty one is none
  const orNone = (text: string | null | undefined): string =>
    text === undefined || text === null || text.trim() === '' ? '' : text;
  return {
    ...values,
    ...rest,
    tags: (tags ?? values.tags).filter((tag) => tag.trim() !== ''),
    photographer: orNone(photographer ?? values.photographer),
    license: orNone(license === undefined ? values.license : license),
    listedValue: undefined,
  };
}

/** One edit as text; only the key of that field changes. */
function editText<K extends keyof SidecarEdits>(
  text: string,
  key: K,
  value: SidecarEdits[K] | null,
): string {
  const { contents } = parseDocument(text);
  const map = isMap(contents) ? contents : null;
  // No license of its own, or listed: the key goes
  if (value === undefined || value === null || value === true) {
    return map ? removeKey(text, map, key) : text;
  }
  return setKey(text, map, key, value);
}

/**
 * Changes the edited fields in the sidecar's text and leaves everything else
 * as it is (ADR-023). Writes nothing, and throws, when a field can't be read
 * or when the new text wouldn't say exactly what the editor shows.
 */
export async function writeSidecarEdits(
  sidecarPath: string,
  edits: SidecarEdits,
): Promise<void> {
  const before = await readFile(sidecarPath, 'utf-8');
  const values = readValues(before);
  const fields = (Object.keys(edits) as (keyof SidecarEdits)[]).filter(
    (field) => edits[field] !== undefined,
  );
  const blocked = values.unreadable.find(({ field }) =>
    fields.some((edited) => edited === field),
  );
  if (blocked) {
    throw new Error(
      `${blocked.field} can't be changed here: fix it in the file`,
    );
  }

  let after = before;
  for (const field of fields) after = editText(after, field, edits[field]);
  if (after === before) return;

  if (
    !onlyKeysChanged(before, after, fields) ||
    !isDeepStrictEqual(
      shownValues(readValues(after), {}),
      shownValues(values, edits),
    )
  ) {
    throw new Error(
      `could not change ${fields.join(', ')} safely; edit the file by hand`,
    );
  }
  await writeFile(sidecarPath, after, 'utf-8');
}

/**
 * The EXIF line shown above a photo's fields in both sidecar editors. Like
 * the themes, it leaves out numbers that are 0.
 */
export function buildContextLine(target: SidecarEditTarget): string {
  const v = target.currentValues;
  if (v.problem !== undefined) return v.problem;
  const parts: string[] = [];
  if (v.camera) parts.push(tidyCamera(v.camera));
  if (v.date) parts.push(formatIsoDay(v.date));
  if (v.lens) parts.push(tidyLens(v.lens));
  if (v.focal_length) {
    parts.push(`${String(v.focal_length)}mm`);
  }
  if (v.iso) parts.push(`ISO ${String(v.iso)}`);
  if (v.aperture) parts.push(`f/${String(v.aperture)}`);
  if (v.shutter_speed) parts.push(`${v.shutter_speed}s`);
  return parts.length > 0 ? parts.join(' · ') : 'No EXIF data';
}
