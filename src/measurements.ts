/**
 * Numbers of a photo: focal length, aperture, ISO and GPS (ADR-023). Values
 * are rounded and freed of their unit here, where they enter Obscura from
 * EXIF or a sidecar; templates and editors get finished numbers.
 */

export type NumberField =
  'focal_length' | 'aperture' | 'iso' | 'gps_lat' | 'gps_lon';

const ROUNDED: ReadonlySet<NumberField> = new Set(['focal_length', 'aperture']);

const NUMBER = '([+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))';
// Also with a decimal comma (2,8), but not 1,200: that could be thousands.
const LENS_NUMBER = '((?:\\d+(?:\\.\\d+)?|\\.\\d+|\\d+,\\d{1,2}))';
const PLAIN = new RegExp(`^${NUMBER}$`, 'u');

/** How photographers write them; templates add the unit themselves. */
const NOTATION: Partial<Readonly<Record<NumberField, RegExp>>> = {
  focal_length: new RegExp(`^${LENS_NUMBER}\\s*(?:mm)?$`, 'iu'),
  aperture: new RegExp(`^(?:[fƒ]\\s*/?\\s*)?${LENS_NUMBER}$`, 'iu'),
  iso: new RegExp(`^iso\\s*${NUMBER}$`, 'iu'),
};

/** Two decimals: 8.23423451 → 8.23. The only rounding of photo values. */
export function roundMeasurement(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * A number field as typed, `50mm`, `f/2,8` and `ISO 200` included; undefined
 * when it isn't a number. Focal length and aperture are rounded.
 */
export function readMeasurement(
  field: NumberField,
  value: string | number,
): number | undefined {
  let number = value;
  if (typeof number === 'string') {
    const text = number.trim();
    const match = PLAIN.exec(text) ?? NOTATION[field]?.exec(text);
    if (!match) return undefined;
    number = Number(match[1]?.replace(',', '.'));
  }
  if (!Number.isFinite(number)) return undefined;
  return ROUNDED.has(field) ? roundMeasurement(number) : number;
}
