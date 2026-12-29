/**
 * Numbers of a photo: focal length, aperture, ISO, shutter speed and GPS
 * (ADR-023). Values are rounded and freed of their unit here, where they
 * enter Obscura from EXIF or a sidecar; templates and editors get finished
 * numbers.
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

const FRACTION_OF_A_SECOND = /^(\d+\/\d+)\s*s$/iu;
// What Obscura 0.6.1 and older generated for an unknown exposure time.
const UNKNOWN_TIME = /^(?:1\/(?:Infinity|NaN)|Infinitys)$/u;
const SECONDS = new RegExp(`^${LENS_NUMBER}\\s*s?$`, 'iu');

/** GPS to 6 decimals, about 10 cm: 52.50833055555555 → 52.508331. */
export function roundCoordinate(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/** Two decimals: 8.23423451 → 8.23. Coordinates have roundCoordinate. */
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

/**
 * A shutter speed as typed, without its unit: `2s` → "2", `1/250s` → "1/250".
 * Obscura 0.6.1 and older wrote the unit into generated sidecars. From one
 * second up it is rounded. Their "1/Infinity" for an unknown time reads as
 * empty. Anything else stays as it is.
 */
export function readShutterSpeed(value: string): string {
  const text = value.trim();
  if (UNKNOWN_TIME.test(text)) return '';
  const fraction = FRACTION_OF_A_SECOND.exec(text)?.[1];
  if (fraction !== undefined) return fraction;
  const number = SECONDS.exec(text)?.[1];
  if (number === undefined) return value;
  const seconds = Number(number.replace(',', '.'));
  return String(seconds >= 1 ? roundMeasurement(seconds) : seconds);
}
