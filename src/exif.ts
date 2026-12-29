import exifr from 'exifr';
import { readFile } from 'node:fs/promises';
import { relative } from 'node:path';
import type { ExifData, PhotoMetadata } from './types.js';
import { parsePhotoDate } from './dates.js';
import { roundMeasurement } from './measurements.js';
import type { Message } from './messages.js';

export interface ExifWarning {
  readonly filePath: string;
  readonly issues: readonly string[];
}

export interface ExifResultWithWarning {
  readonly data: ExifData;
  readonly warning: ExifWarning;
}

export interface ExifResultClean {
  readonly data: ExifData;
  readonly warning?: undefined;
}

export type ExifResult = ExifResultWithWarning | ExifResultClean;

interface ExifrOutput {
  // Raw EXIF text ("2024:06:01 23:30:00"), see `reviveValues` in readExif.
  DateTimeOriginal?: string;
  CreateDate?: string;
  Make?: string;
  Model?: string;
  LensModel?: string;
  LensMake?: string;
  ISO?: number;
  FNumber?: number;
  FocalLength?: number;
  ExposureTime?: number;
  latitude?: number;
  longitude?: number;
  Artist?: string;
}

const EXIF_PICK_FIELDS = [
  'DateTimeOriginal',
  'CreateDate',
  'Make',
  'Model',
  'LensModel',
  'LensMake',
  'ISO',
  'FNumber',
  'FocalLength',
  'ExposureTime',
  'latitude',
  'longitude',
  'Artist',
];

function buildCameraString(
  make: string | undefined,
  model: string | undefined,
): string | undefined {
  if (!model) return undefined;
  // Many cameras include the make in the model string (e.g. "NIKON D850")
  if (make && !model.toUpperCase().startsWith(make.toUpperCase())) {
    return `${make} ${model}`;
  }
  return model;
}

/**
 * Undefined when the camera didn't know the value: some write 0 (a manual
 * lens, for example), and a broken EXIF fraction arrives as NaN or Infinity.
 */
function known(value: number | undefined): number | undefined {
  return value !== undefined && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

/**
 * Without a unit, for long exposures too: templates add the "s".
 *
 * `1/N` up to 1/4 s. Above that whole denominators are too far apart (0.8 s
 * would become 1/1), so only times that match one, 1/2 and 1/3, are written
 * as a fraction, all others in seconds.
 *
 * Undefined when the time is unknown, see `known`.
 */
export function formatShutterSpeed(seconds: number): string | undefined {
  if (known(seconds) === undefined) return undefined;
  const rounded = roundMeasurement(seconds);
  if (rounded >= 1) return String(rounded);
  const denominator = Math.round(1 / seconds);
  if (seconds > 0.25 && rounded !== roundMeasurement(1 / denominator)) {
    return String(rounded);
  }
  return `1/${String(denominator)}`;
}

function buildExifData(parsed: ExifrOutput): ExifData {
  // Placeholders like "0000:00:00 00:00:00" or 1970-01-01 fall through to
  // CreateDate.
  const date =
    parsePhotoDate(parsed.DateTimeOriginal) ??
    parsePhotoDate(parsed.CreateDate);
  const camera = buildCameraString(parsed.Make, parsed.Model);
  const lens = parsed.LensModel;
  const focalLength = known(parsed.FocalLength);
  const focal_length =
    focalLength !== undefined ? roundMeasurement(focalLength) : undefined;
  const iso = known(parsed.ISO);
  const fNumber = known(parsed.FNumber);
  const aperture =
    fNumber !== undefined ? roundMeasurement(fNumber) : undefined;
  const shutter_speed =
    parsed.ExposureTime !== undefined
      ? formatShutterSpeed(parsed.ExposureTime)
      : undefined;
  const gps_lat = parsed.latitude;
  const gps_lon = parsed.longitude;
  const photographer = parsed.Artist;

  const result: {
    date?: Date;
    camera?: string;
    lens?: string;
    focal_length?: number;
    iso?: number;
    aperture?: number;
    shutter_speed?: string;
    gps_lat?: number;
    gps_lon?: number;
    photographer?: string;
  } = {};

  if (date !== undefined) result.date = date;
  if (camera !== undefined) result.camera = camera;
  if (lens !== undefined) result.lens = lens;
  if (focal_length !== undefined) result.focal_length = focal_length;
  if (iso !== undefined) result.iso = iso;
  if (aperture !== undefined) result.aperture = aperture;
  if (shutter_speed !== undefined) result.shutter_speed = shutter_speed;
  if (gps_lat !== undefined) result.gps_lat = gps_lat;
  if (gps_lon !== undefined) result.gps_lon = gps_lon;
  if (photographer !== undefined) result.photographer = photographer;

  return result;
}

function collectIssues(parsed: ExifrOutput): string[] {
  const issues: string[] = [];
  if (!parsed.DateTimeOriginal && !parsed.CreateDate) issues.push('no date');
  if (!parsed.Model) issues.push('no camera info');
  if (!parsed.LensModel) issues.push('no lens info');
  return issues;
}

export async function readExif(filePath: string): Promise<ExifResult> {
  let parsed: ExifrOutput | null | undefined;

  try {
    // Read the file ourselves rather than handing exifr a path. exifr's
    // chunked file reader calls `FileHandle.stat(path)`, passing a string
    // where Node expects an options object; Node rejects that, so every
    // path-based parse throws and leaks the open handle. exifr 7.1.3 is the
    // final release, so this is not fixable by upgrading.
    const buffer = await readFile(filePath);
    parsed = (await exifr.parse(buffer, {
      pick: EXIF_PICK_FIELDS,
      gps: true,
      // Keep dates as the camera's text. Revived, exifr would build a local
      // Date, which shifts the day depending on the build timezone (ADR-017).
      exif: { reviveValues: false },
    })) as ExifrOutput | null | undefined;
  } catch {
    return {
      data: {},
      warning: { filePath, issues: ['corrupt EXIF'] },
    };
  }

  if (!parsed) {
    return {
      data: {},
      warning: { filePath, issues: ['no EXIF data'] },
    };
  }

  const data = buildExifData(parsed);
  const issues = collectIssues(parsed);

  if (issues.length > 0) {
    return { data, warning: { filePath, issues } };
  }

  return { data };
}

/**
 * One warning per photo. Only gallery loading reports EXIF warnings now
 * (obscura-rb31); this stays as a guard against a photo reported twice.
 */
export function mergeExifWarnings(
  warnings: readonly ExifWarning[],
): readonly ExifWarning[] {
  const byFile = new Map<string, string[]>();
  for (const { filePath, issues } of warnings) {
    const merged = byFile.get(filePath) ?? [];
    for (const issue of issues) {
      if (!merged.includes(issue)) merged.push(issue);
    }
    byFile.set(filePath, merged);
  }
  return [...byFile].map(([filePath, issues]) => ({ filePath, issues }));
}

/**
 * The warning for a photo once its sidecar is merged in: only date, camera
 * or lens missing from both the file and the sidecar count (obscura-rb31).
 * A file without usable EXIF keeps its label while anything is missing.
 */
export function exifWarningAfterMerge(
  filePath: string,
  fileWarning: ExifWarning | undefined,
  metadata: Pick<PhotoMetadata, 'date' | 'camera' | 'lens'>,
): ExifWarning | undefined {
  const missing: string[] = [];
  if (metadata.date === undefined) missing.push('no date');
  if (metadata.camera === undefined) missing.push('no camera info');
  if (metadata.lens === undefined) missing.push('no lens info');
  if (missing.length === 0) return undefined;

  const unreadable = fileWarning?.issues.some(
    (issue) => issue === 'no EXIF data' || issue === 'corrupt EXIF',
  );
  return unreadable === true && fileWarning !== undefined
    ? fileWarning
    : { filePath, issues: missing };
}

/** What a normal build shows instead of the list: two lines. */
export function exifSummaryMessage(count: number): Message {
  return {
    kind: 'warning',
    text: `${String(count)} photo${count === 1 ? '' : 's'} with incomplete EXIF data (missing camera, lens or date).`,
    details: ['List them with: `npm run build -- --with-warnings`.'],
  };
}

/**
 * The full list; paths relative to `projectDir` when given. No message
 * when no photo is missing anything.
 */
export function exifListMessage(
  warnings: readonly ExifWarning[],
  projectDir?: string,
): Message | undefined {
  if (warnings.length === 0) return undefined;
  const photos = warnings.map((w) => {
    const path =
      projectDir === undefined ? w.filePath : relative(projectDir, w.filePath);
    return `- ${path} (${w.issues.join(', ')})`;
  });
  return {
    kind: 'warning',
    text: `Missing or corrupt EXIF data in ${String(warnings.length)} photo${warnings.length === 1 ? '' : 's'}:`,
    details: [
      ...photos,
      'Tip: fill in the missing fields in the corresponding sidecar YAML files.',
    ],
  };
}
