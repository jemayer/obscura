/**
 * Readable camera and lens names (obscura-3ui8).
 *
 * Some makers write their company name as the EXIF make ("LEICA CAMERA AG",
 * "RICOH IMAGING COMPANY, LTD."), which made camera names like
 * "LEICA CAMERA AG LEICA Q2". Sidecars keep the name they were generated
 * with, so names are tidied both when reading EXIF and when reading sidecars;
 * the YAML files stay as they are.
 */

/** Company suffixes after the brand in an EXIF make, longest first. */
const COMPANY_SUFFIX =
  'IMAGING COMPANY, LTD\\.|IMAGING CORP\\.|CAMERA AG|CORPORATION|CORP\\.|CO\\., LTD\\.|Digital Solutions';

const MAKE_WITH_SUFFIX = new RegExp(`^(.+?)\\s+(?:${COMPANY_SUFFIX})$`, 'iu');
const STORED_WITH_SUFFIX = new RegExp(
  `^(.+?\\s+(?:${COMPANY_SUFFIX}))\\s+(.+)$`,
  'iu',
);

/** Brands a maker also sells under: Ricoh reports Pentax cameras. */
const SIBLING_BRANDS: Readonly<Record<string, readonly string[]>> = {
  RICOH: ['PENTAX'],
};

const startsWith = (text: string, prefix: string): boolean =>
  text.toUpperCase().startsWith(prefix.toUpperCase());

/** The camera's name from EXIF make and model, brand once, no company. */
export function cameraName(
  make: string | undefined,
  model: string | undefined,
): string | undefined {
  if (!model) return undefined;
  if (!make) return model;
  const brand = MAKE_WITH_SUFFIX.exec(make)?.[1] ?? make;
  const siblings = SIBLING_BRANDS[brand.toUpperCase()] ?? [];
  if (
    startsWith(model, make) ||
    startsWith(model, brand) ||
    siblings.some((s) => startsWith(model, s))
  ) {
    return model;
  }
  return `${brand} ${model}`;
}

/** Tidies a camera name stored by an older build; others stay as written. */
export function tidyCamera(stored: string): string {
  const match = STORED_WITH_SUFFIX.exec(stored);
  if (!match?.[1] || !match[2]) return stored;
  return cameraName(match[1], match[2]) ?? stored;
}

/** "58.0 mm" → "58 mm", "17.0-70.0 mm" → "17-70 mm"; apertures untouched. */
export function tidyLens(lens: string): string {
  return lens.replace(
    /(?<![\d./Ff])(\d+)\.0+(?=\s*mm\b|-\d+(?:\.\d+)?\s*mm\b)/gu,
    '$1',
  );
}
