import ExifReader from 'exifreader';
import { readFile } from 'node:fs/promises';
import { relative } from 'node:path';
import type { ExifData, PhotoMetadata } from './types.js';
import { parsePhotoDate } from './dates.js';
import { roundCoordinate, roundMeasurement } from './measurements.js';
import type { Message } from './messages.js';

export interface ExifWarning {
  readonly filePath: string;
  readonly issues: readonly string[];
}

export interface ExifResult {
  readonly data: ExifData;
  readonly warning?: ExifWarning;
}

type ExifTags = NonNullable<ExifReader.ExpandedTags['exif']>;
type GpsTags = ExifReader.ExpandedTags['gps'];

export interface ReadExifOptions {
  /**
   * Read the coordinates too. Only for writing a new sidecar, and only when
   * `read_gps_from_files` is on (ADR-024): anywhere else they could reach a
   * theme, and so the site, unasked.
   */
  readonly gps?: boolean;
}

/**
 * EXIF text, as the camera wrote it; dates too (ADR-017). A damaged file can
 * hold numbers where the library's types promise text.
 */
function text(
  tag: { readonly value: unknown } | undefined,
): string | undefined {
  const value: unknown = Array.isArray(tag?.value) ? tag.value[0] : undefined;
  return typeof value === 'string' && value.trim() !== ''
    ? value.trim()
    : undefined;
}

/** An EXIF fraction, [numerator, denominator]. */
function fraction(
  tag: { readonly value: readonly [number, number] } | undefined,
): number | undefined {
  return tag && tag.value[0] / tag.value[1];
}

/** Some cameras write two ISO values; the first one counts. */
function firstNumber(
  tag: { readonly value: number | readonly number[] } | undefined,
): number | undefined {
  const value = tag?.value;
  return typeof value === 'number' ? value : value?.[0];
}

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

/**
 * The position in decimal degrees, or nothing unless it is complete and on
 * the globe. 0/0, in the open Atlantic, is what some cameras write without
 * a fix.
 */
function position(
  gps: GpsTags,
): Pick<ExifData, 'gps_lat' | 'gps_lon'> | undefined {
  const { Latitude: lat = NaN, Longitude: lon = NaN } = gps ?? {};
  // NaN and Infinity fail these comparisons too
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return undefined;
  if (lat === 0 && lon === 0) return undefined;
  return { gps_lat: roundCoordinate(lat), gps_lon: roundCoordinate(lon) };
}

function buildExifData(tags: ExifTags, gps: GpsTags): ExifData {
  // Placeholders like "0000:00:00 00:00:00" or 1970-01-01 fall through to
  // the second date.
  const date =
    parsePhotoDate(text(tags.DateTimeOriginal)) ??
    parsePhotoDate(text(tags.DateTimeDigitized));
  const camera = buildCameraString(text(tags.Make), text(tags.Model));
  const lens = text(tags.LensModel);
  const focalLength = known(fraction(tags.FocalLength));
  const focal_length =
    focalLength !== undefined ? roundMeasurement(focalLength) : undefined;
  const iso = known(firstNumber(tags.ISOSpeedRatings));
  const fNumber = known(fraction(tags.FNumber));
  const aperture =
    fNumber !== undefined ? roundMeasurement(fNumber) : undefined;
  const exposure = fraction(tags.ExposureTime);
  const shutter_speed =
    exposure !== undefined ? formatShutterSpeed(exposure) : undefined;
  const photographer = text(tags.Artist);

  const result: {
    date?: Date;
    camera?: string;
    lens?: string;
    focal_length?: number;
    iso?: number;
    aperture?: number;
    shutter_speed?: string;
    photographer?: string;
  } = {};

  if (date !== undefined) result.date = date;
  if (camera !== undefined) result.camera = camera;
  if (lens !== undefined) result.lens = lens;
  if (focal_length !== undefined) result.focal_length = focal_length;
  if (iso !== undefined) result.iso = iso;
  if (aperture !== undefined) result.aperture = aperture;
  if (shutter_speed !== undefined) result.shutter_speed = shutter_speed;
  if (photographer !== undefined) result.photographer = photographer;

  return { ...result, ...position(gps) };
}

function collectIssues(tags: ExifTags): string[] {
  const issues: string[] = [];
  if (!text(tags.DateTimeOriginal) && !text(tags.DateTimeDigitized)) {
    issues.push('no date');
  }
  if (!text(tags.Model)) issues.push('no camera info');
  if (!text(tags.LensModel)) issues.push('no lens info');
  return issues;
}

export async function readExif(
  filePath: string,
  { gps = false }: ReadExifOptions = {},
): Promise<ExifResult> {
  const nothing = (issue: string): ExifResult => ({
    data: {},
    warning: { filePath, issues: [issue] },
  });

  let tags: ExifReader.ExpandedTags;
  try {
    // Asking for XMP could make the library print a warning (ADR-024)
    tags = ExifReader.load(await readFile(filePath), {
      expanded: true,
      includeTags: { exif: true, gps },
    });
  } catch {
    return nothing('corrupt EXIF');
  }

  // Tags without a use here, such as the orientation, don't count.
  const exif = tags.exif ?? {};
  const data = buildExifData(exif, gps ? tags.gps : undefined);
  if (Object.keys(data).length === 0) return nothing('no EXIF data');

  const issues = collectIssues(exif);
  return issues.length > 0 ? { data, warning: { filePath, issues } } : { data };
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
