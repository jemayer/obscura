import { tidyCamera, tidyLens } from './camera-names.js';
import { readFile } from 'node:fs/promises';
import { parse as parseYaml, YAMLParseError } from 'yaml';
import type { ExifData, PhotoMetadata } from './types.js';
import { sidecarPathForPhoto } from './sidecar.js';
import { parsePhotoDate } from './dates.js';

/**
 * A sidecar as YAML parsed it. The text fields are `unknown`: YAML reads
 * `title: 1984`, `lens: 50` or `tags: [2024]` as numbers, so they are turned
 * into strings here, once, before anything else sees them (obscura-c51x,
 * obscura-m1r2).
 */
interface RawSidecar {
  title?: unknown;
  date?: string | Date;
  camera?: unknown;
  lens?: unknown;
  focal_length?: number;
  iso?: number;
  aperture?: number;
  shutter_speed?: unknown;
  gps_lat?: number;
  gps_lon?: number;
  location?: unknown;
  caption?: unknown;
  photographer?: unknown;
  tags?: unknown;
  license?: unknown;
  listed?: unknown;
}

function isSidecar(value: unknown): value is RawSidecar {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Why a sidecar can't be read, and where if the YAML parser knows. */
export interface SidecarProblem {
  readonly line?: number;
  readonly reason: string;
}

/**
 * Sidecars that exist but can't be read. This stops the build: without its
 * sidecar a photo would also lose `listed: false` and its license, so a
 * hidden photo would be published (obscura-fqlw).
 */
export class UnreadableSidecarsError extends Error {
  /** One line per sidecar: path, line and reason. */
  readonly details: readonly string[];

  constructor(sidecars: readonly (SidecarProblem & { path: string })[]) {
    const count =
      sidecars.length === 1
        ? '1 sidecar'
        : `${String(sidecars.length)} sidecars`;
    super(`${count} can't be read.`);
    this.name = 'UnreadableSidecarsError';
    this.details = sidecars.map(({ path, line, reason }) =>
      line === undefined
        ? `${path}: ${reason}`
        : `${path}, line ${String(line)}: ${reason}`,
    );
  }
}

function sidecarProblem(error: unknown): SidecarProblem {
  if (!(error instanceof Error)) return { reason: 'unknown error' };
  // The parser's message goes on with the position and an excerpt
  const [firstLine = ''] = error.message.split('\n');
  if (!(error instanceof YAMLParseError)) return { reason: firstLine };
  const line = error.linePos?.[0].line;
  return {
    reason: firstLine.replace(/ at line \d+, column \d+:$/u, ''),
    ...(line === undefined ? {} : { line }),
  };
}

interface SidecarResult {
  readonly sidecar?: RawSidecar;
  readonly problem?: SidecarProblem;
}

/** Neither sidecar nor problem: there is no sidecar, or it is empty. */
async function loadSidecar(photoPath: string): Promise<SidecarResult> {
  try {
    const content = await readFile(sidecarPathForPhoto(photoPath), 'utf-8');
    const parsed: unknown = parseYaml(content);
    if (isSidecar(parsed)) return { sidecar: parsed };
    if (parsed === null || parsed === undefined) return {};
    return {
      problem: { reason: 'No fields found, expected lines like "title: …"' },
    };
  } catch (error: unknown) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return {};
    }
    return { problem: sidecarProblem(error) };
  }
}

/** A scalar as text: numbers and booleans become their YAML spelling. */
function text(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return undefined;
}

function textList(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    const t = text(item);
    return t === undefined ? [] : [t];
  });
}

/** Blank text (empty or only spaces) counts as not given. */
function nonEmpty(value: string | undefined): string | undefined {
  if (value === undefined || value.trim() === '') return undefined;
  return value;
}

/**
 * `listed` in a sidecar or galleries.yaml: absent means listed, a boolean is
 * read as it is; anything else (empty `listed:`, which YAML reads as null,
 * `"false"`, `no`, which YAML 1.2 reads as text, a number) is `'invalid'`.
 */
export function parseListed(value: unknown): boolean | 'invalid' {
  if (value === undefined) return true;
  if (typeof value === 'boolean') return value;
  return 'invalid';
}

export function mergeMetadata(
  exif: ExifData,
  sidecar: RawSidecar | undefined,
  defaultLicense: string = 'all-rights-reserved',
  defaultPhotographer: string = '',
): PhotoMetadata {
  const sidecarDate = parsePhotoDate(sidecar?.date);
  const sidecarCamera = sidecar ? nonEmpty(text(sidecar.camera)) : undefined;
  const sidecarLens = sidecar ? nonEmpty(text(sidecar.lens)) : undefined;

  const result: {
    title: string;
    date?: Date;
    camera?: string;
    lens?: string;
    focal_length?: number;
    iso?: number;
    aperture?: number;
    shutter_speed?: string;
    gps_lat?: number;
    gps_lon?: number;
    location: string;
    caption: string;
    tags: readonly string[];
    license: string;
    photographer: string;
    listed?: false;
  } = {
    title: text(sidecar?.title) ?? '',
    location: text(sidecar?.location) ?? '',
    caption: text(sidecar?.caption) ?? '',
    tags: textList(sidecar?.tags),
    license: nonEmpty(text(sidecar?.license)) ?? defaultLicense,
    photographer:
      nonEmpty(text(sidecar?.photographer)) ??
      exif.photographer ??
      defaultPhotographer,
  };

  // Sidecar wins on conflict; filter out epoch dates from EXIF too
  const date = sidecarDate ?? parsePhotoDate(exif.date);
  // Files keep the camera's own text ("LEICA CAMERA AG LEICA Q2"); the
  // names are tidied only here, for showing (obscura-3ui8).
  const rawCamera = sidecarCamera ?? exif.camera;
  const rawLens = sidecarLens ?? exif.lens;
  const camera = rawCamera === undefined ? undefined : tidyCamera(rawCamera);
  const lens = rawLens === undefined ? undefined : tidyLens(rawLens);
  const focal_length = sidecar?.focal_length ?? exif.focal_length;
  const iso = sidecar?.iso ?? exif.iso;
  const aperture = sidecar?.aperture ?? exif.aperture;
  const shutter_speed =
    nonEmpty(text(sidecar?.shutter_speed)) ?? exif.shutter_speed;
  const gps_lat = sidecar?.gps_lat ?? exif.gps_lat;
  const gps_lon = sidecar?.gps_lon ?? exif.gps_lon;

  if (date !== undefined) result.date = date;
  if (camera !== undefined) result.camera = camera;
  if (lens !== undefined) result.lens = lens;
  if (focal_length !== undefined) result.focal_length = focal_length;
  if (iso !== undefined) result.iso = iso;
  if (aperture !== undefined) result.aperture = aperture;
  if (shutter_speed !== undefined) result.shutter_speed = shutter_speed;
  if (gps_lat !== undefined) result.gps_lat = gps_lat;
  if (gps_lon !== undefined) result.gps_lon = gps_lon;
  if (parseListed(sidecar?.listed) === false) result.listed = false;

  return result;
}

export interface LoadedMetadata {
  readonly metadata: PhotoMetadata;
  /** The sidecar has a `listed` the build can't read (see parseListed). */
  readonly invalidListed: boolean;
  /** The sidecar's `listed` as written, for the warning about it. */
  readonly listedValue: unknown;
  /** The sidecar exists but can't be read; `metadata` is without it. */
  readonly problem?: SidecarProblem;
}

export async function loadAndMergeMetadata(
  photoPath: string,
  exif: ExifData,
  defaultLicense: string = 'all-rights-reserved',
  defaultPhotographer: string = '',
): Promise<LoadedMetadata> {
  const { sidecar, problem } = await loadSidecar(photoPath);
  return {
    metadata: mergeMetadata(exif, sidecar, defaultLicense, defaultPhotographer),
    invalidListed: parseListed(sidecar?.listed) === 'invalid',
    listedValue: sidecar?.listed,
    ...(problem ? { problem } : {}),
  };
}
