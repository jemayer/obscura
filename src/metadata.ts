import { tidyCamera, tidyLens } from './camera-names.js';
import { readFile } from 'node:fs/promises';
import type { ExifData, PhotoMetadata } from './types.js';
import { sidecarPathForPhoto } from './sidecar.js';
import { parsePhotoDate } from './dates.js';
import {
  parseSidecar,
  type SidecarValues,
  type UnreadableValue,
} from './sidecar-values.js';
import { ErrorWithDetails } from './messages.js';
import {
  describeProblem,
  fileProblem,
  type FileProblem,
} from './yaml-errors.js';

/**
 * Sidecars that exist but can't be read. This stops the build: without its
 * sidecar a photo would also lose `listed: false` and its license, so a
 * hidden photo would be published (obscura-fqlw).
 */
export class UnreadableSidecarsError extends ErrorWithDetails {
  constructor(sidecars: readonly (FileProblem & { path: string })[]) {
    const count =
      sidecars.length === 1
        ? '1 sidecar'
        : `${String(sidecars.length)} sidecars`;
    super(
      `${count} can't be read.`,
      sidecars.map(({ path, ...problem }) => describeProblem(path, problem)),
    );
    this.name = 'UnreadableSidecarsError';
  }
}

interface SidecarResult {
  readonly sidecar?: SidecarValues;
  readonly problem?: FileProblem;
}

/** Neither sidecar nor problem: there is no sidecar, or it is empty. */
async function loadSidecar(photoPath: string): Promise<SidecarResult> {
  try {
    const content = await readFile(sidecarPathForPhoto(photoPath), 'utf-8');
    const sidecar = parseSidecar(content);
    return sidecar ? { sidecar } : {};
  } catch (error: unknown) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return {};
    }
    return { problem: fileProblem(error) };
  }
}

export function mergeMetadata(
  exif: ExifData,
  sidecar: SidecarValues | undefined,
  defaultLicense: string = 'all-rights-reserved',
  defaultPhotographer: string = '',
): PhotoMetadata {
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
    title: sidecar?.title ?? '',
    location: sidecar?.location ?? '',
    caption: sidecar?.caption ?? '',
    tags: sidecar?.tags ?? [],
    license: sidecar?.license ?? defaultLicense,
    photographer:
      sidecar?.photographer ?? exif.photographer ?? defaultPhotographer,
  };

  // Sidecar wins on conflict; filter out epoch dates from EXIF too
  const date = sidecar?.date ?? parsePhotoDate(exif.date);
  // Files keep the camera's own text ("LEICA CAMERA AG LEICA Q2"); the
  // names are tidied only here, for showing (obscura-3ui8).
  const rawCamera = sidecar?.camera ?? exif.camera;
  const rawLens = sidecar?.lens ?? exif.lens;
  const camera = rawCamera === undefined ? undefined : tidyCamera(rawCamera);
  const lens = rawLens === undefined ? undefined : tidyLens(rawLens);
  const focal_length = sidecar?.focal_length ?? exif.focal_length;
  const iso = sidecar?.iso ?? exif.iso;
  const aperture = sidecar?.aperture ?? exif.aperture;
  const shutter_speed = sidecar?.shutter_speed ?? exif.shutter_speed;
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
  if (sidecar?.listed === false) result.listed = false;

  return result;
}

export interface LoadedMetadata {
  readonly metadata: PhotoMetadata;
  /** The sidecar has a `listed` the build can't read (see parseListed). */
  readonly invalidListed: boolean;
  /** The sidecar's `listed` as written, for the warning about it. */
  readonly listedValue: unknown;
  /** The sidecar's values that can't be read; `metadata` is without them. */
  readonly unreadable: readonly UnreadableValue[];
  /** The sidecar exists but can't be read; `metadata` is without it. */
  readonly problem?: FileProblem;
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
    invalidListed: sidecar?.listed === 'invalid',
    listedValue: sidecar?.listedValue,
    unreadable: sidecar?.unreadable ?? [],
    ...(problem ? { problem } : {}),
  };
}
