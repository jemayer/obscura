import type { PhotoMetadata } from '../types.js';

export interface HoistResult {
  /** Set when every photo had the same `license`; the shared value. */
  readonly siteLicense?: string;
  /** The site's known default, or else the `photographer` all photos share. */
  readonly defaultPhotographer?: string;
  /** Per-photo metadata with the hoisted fields removed where they matched. */
  readonly strippedMetadata: readonly Partial<PhotoMetadata>[];
}

/**
 * Detect uniform values across all photos for `license` and `photographer`
 * and hoist them out of per-photo sidecars. Photos whose value differs from
 * the hoisted default keep the per-sidecar field as an override.
 *
 * Only hoists when EVERY photo specified the same value — partial coverage
 * (e.g. some photos missing the field) is not hoisted, because the absent
 * sidecars would then implicitly inherit a value the upstream may not have
 * intended.
 *
 * `knownPhotographer` is the site's own `default_photographer`, when its pages
 * name it. It always wins: a different name that all photos share is an
 * override on each of them and stays in the sidecars.
 */
export function hoistCommonFields(
  metadataList: readonly Partial<PhotoMetadata>[],
  knownPhotographer?: string,
): HoistResult {
  const uniformValue = (
    pick: (m: Partial<PhotoMetadata>) => string | undefined,
  ): string | undefined => {
    const values = metadataList.map(pick);
    if (values.length === 0 || values.some((v) => v === undefined))
      return undefined;
    const unique = new Set(values);
    return unique.size === 1 ? values[0] : undefined;
  };

  const siteLicense = uniformValue((m) => m.license);
  const defaultPhotographer =
    knownPhotographer ?? uniformValue((m) => m.photographer);

  const strippedMetadata = metadataList.map((m): Partial<PhotoMetadata> => {
    const result: Partial<PhotoMetadata> = {};
    for (const [key, val] of Object.entries(m)) {
      if (key === 'license' && val === siteLicense) continue;
      if (key === 'photographer' && val === defaultPhotographer) continue;
      (result as Record<string, unknown>)[key] = val;
    }
    return result;
  });

  return {
    ...(siteLicense !== undefined && { siteLicense }),
    ...(defaultPhotographer !== undefined && { defaultPhotographer }),
    strippedMetadata,
  };
}
