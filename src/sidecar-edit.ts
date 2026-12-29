import { readdir, readFile } from 'node:fs/promises';
import { resolve, basename } from 'node:path';
import { parseDocument } from 'yaml';
import { writeFile } from 'node:fs/promises';
import { isPhotoFile, sidecarPathForPhoto } from './sidecar.js';
import { tidyCamera, tidyLens } from './camera-names.js';
import { formatIsoDay, parseContentDate } from './dates.js';
import { parseListed } from './sidecar-values.js';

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
  /** `null` removes the key, so the photo falls back to the site license. */
  readonly license?: string | null;
  /** `false` writes `listed: false`; `true` removes the key. */
  readonly listed?: boolean;
}

/** A value `parseListed` can't read, written the way YAML would show it. */
function unreadableText(value: unknown): string {
  return value === null ? '' : JSON.stringify(value);
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value;
  return '';
}

function asStringArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

export function loadSidecarSnapshot(content: string): SidecarSnapshot {
  const doc = parseDocument(content);
  const data = doc.toJSON() as Record<string, unknown> | null;
  if (data === null || typeof data !== 'object') {
    return { title: '', location: '', caption: '', tags: [] };
  }
  const camera = asString(data['camera']);
  const lens = asString(data['lens']);
  const date = parseContentDate(data['date']);

  const license = asString(data['license']);
  const listed = parseListed(data['listed']);
  const photographer = asString(data['photographer']);
  const base = {
    title: asString(data['title']),
    location: asString(data['location']),
    caption: asString(data['caption']),
    tags: asStringArray(data['tags']),
    ...(license ? { license } : {}),
    ...(listed === false ? { listed } : {}),
    ...(listed === 'invalid'
      ? { listedUnreadable: unreadableText(data['listed']) }
      : {}),
    ...(photographer ? { photographer } : {}),
  };

  const focal_length =
    typeof data['focal_length'] === 'number' ? data['focal_length'] : undefined;
  const iso = typeof data['iso'] === 'number' ? data['iso'] : undefined;
  const aperture =
    typeof data['aperture'] === 'number' ? data['aperture'] : undefined;
  const shutter_speed = asString(data['shutter_speed']);

  return {
    ...base,
    ...(camera ? { camera } : {}),
    ...(lens ? { lens } : {}),
    ...(date !== undefined ? { date } : {}),
    ...(focal_length !== undefined ? { focal_length } : {}),
    ...(iso !== undefined ? { iso } : {}),
    ...(aperture !== undefined ? { aperture } : {}),
    ...(shutter_speed ? { shutter_speed } : {}),
  };
}

export async function loadSidecarSnapshotFromFile(
  sidecarPath: string,
): Promise<SidecarSnapshot> {
  try {
    const content = await readFile(sidecarPath, 'utf-8');
    return loadSidecarSnapshot(content);
  } catch {
    return { title: '', location: '', caption: '', tags: [] };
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

export async function writeSidecarEdits(
  sidecarPath: string,
  edits: SidecarEdits,
): Promise<void> {
  const content = await readFile(sidecarPath, 'utf-8');
  const doc = parseDocument(content);

  if (edits.title !== undefined) {
    doc.set('title', edits.title);
  }
  if (edits.location !== undefined) {
    doc.set('location', edits.location);
  }
  if (edits.caption !== undefined) {
    doc.set('caption', edits.caption);
  }
  if (edits.tags !== undefined) {
    doc.set('tags', [...edits.tags]);
  }
  if (edits.license === null) {
    doc.delete('license');
  } else if (edits.license !== undefined) {
    doc.set('license', edits.license);
  }
  if (edits.listed === false) {
    doc.set('listed', false);
  } else if (edits.listed === true) {
    doc.delete('listed');
  }

  await writeFile(sidecarPath, doc.toString(), 'utf-8');
}

/** The EXIF line shown above a photo's fields in both sidecar editors. */
export function buildContextLine(target: SidecarEditTarget): string {
  const v = target.currentValues;
  const parts: string[] = [];
  if (v.camera) parts.push(tidyCamera(v.camera));
  if (v.date) parts.push(formatIsoDay(v.date));
  if (v.lens) parts.push(tidyLens(v.lens));
  if (v.focal_length !== undefined) {
    parts.push(`${String(v.focal_length)}mm`);
  }
  if (v.iso !== undefined) parts.push(`ISO ${String(v.iso)}`);
  if (v.aperture !== undefined) parts.push(`f/${String(v.aperture)}`);
  if (v.shutter_speed) parts.push(`${v.shutter_speed}s`);
  return parts.length > 0 ? parts.join(' · ') : 'No EXIF data';
}
