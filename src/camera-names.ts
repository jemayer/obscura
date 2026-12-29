/**
 * Readable camera and lens names (obscura-3ui8).
 *
 * Some makers write their company name as the EXIF make ("LEICA CAMERA AG",
 * "RICOH IMAGING COMPANY, LTD."), which made camera names like
 * "LEICA CAMERA AG LEICA Q2". EXIF and sidecars keep the camera's own text;
 * names are tidied only when shown (site and sidecar editors), so a mistake
 * here never ends up in a file.
 */

/**
 * Company suffixes after the brand in an EXIF make, longest first. Stored
 * names can be typed by hand, so a plain "Company" counts only after Kodak.
 */
const COMPANY_SUFFIX = [
  'IMAGING COMPANY, LTD\\.',
  'IMAGING CORP\\.',
  'RICOH IMAGING', // "PENTAX RICOH IMAGING"
  'CAMERA AG',
  'CORPORATION',
  'CORP\\.',
  '(?:OPTICAL |COMPUTER )?CO\\., ?LTD\\.?',
  '(?<=KODAK )COMPANY',
  'Digital Solutions',
].join('|');

const MAKE_WITH_SUFFIX = new RegExp(`^(.+?)\\s+(?:${COMPANY_SUFFIX})$`, 'iu');
const STORED_WITH_SUFFIX = new RegExp(
  `^(.+?\\s+(?:${COMPANY_SUFFIX}))\\s+(.+)$`,
  'iu',
);

/** Brands in the model that differ from the make: Ricoh reports Pentax. */
const SIBLING_BRANDS: Readonly<Record<string, readonly string[]>> = {
  RICOH: ['PENTAX'],
  'EASTMAN KODAK': ['KODAK'],
};

const startsWith = (text: string, prefix: string): boolean =>
  text.toUpperCase().startsWith(prefix.toUpperCase());

/** Make and model as one name, brand once, no company (used by tidyCamera). */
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

/** Tidies a stored "make model" name; any other name stays as written. */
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
