/**
 * Content dates (photo capture dates, blog post dates) are wall-clock values
 * without a timezone: "the date as written". They are stored as a Date whose
 * UTC fields hold the written year, month, day and time, and must only be read
 * with UTC getters — never with local getters or `new Date(string)`. This keeps
 * them identical in every build timezone. See ADR-017.
 */

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// YYYY-MM-DD or YYYY:MM:DD (EXIF), optionally followed by HH:MM[:SS]. Anything
// after that — fractions, `Z`, `-05:00` — is ignored: the written value wins.
const WALL_CLOCK =
  /^(\d{4})[-:](\d{2})[-:](\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/u;

function fromParts(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): Date | undefined {
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  // Date.UTC rolls over (2024-02-30 → 1 March); reject instead of guessing.
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute ||
    date.getUTCSeconds() !== second
  ) {
    return undefined;
  }
  return date;
}

/**
 * Parse a content date from a sidecar, frontmatter, EXIF text, or a Date that
 * already follows the content-date convention. Returns undefined for empty,
 * malformed, or impossible values.
 */
export function parseContentDate(value: unknown): Date | undefined {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value;
  }
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  if (text === '') return undefined;

  const match = WALL_CLOCK.exec(text);
  if (match) {
    const [, y, mo, d, h, mi, s] = match;
    return fromParts(
      Number(y),
      Number(mo),
      Number(d),
      Number(h ?? 0),
      Number(mi ?? 0),
      Number(s ?? 0),
    );
  }

  // Free-form text like "June 15, 2024": JavaScript reads it in local time,
  // so carry its local fields over as the written wall-clock value.
  const loose = new Date(text);
  if (Number.isNaN(loose.getTime())) return undefined;
  return fromParts(
    loose.getFullYear(),
    loose.getMonth() + 1,
    loose.getDate(),
    loose.getHours(),
    loose.getMinutes(),
    loose.getSeconds(),
  );
}

/** True for 1 January 1970 — an EXIF/default placeholder, not a real date. */
export function isEpochDay(date: Date): boolean {
  return formatIsoDay(date) === '1970-01-01';
}

/** Parse a photo date, treating the 1970-01-01 placeholder as missing. */
export function parsePhotoDate(value: unknown): Date | undefined {
  const date = parseContentDate(value);
  return date === undefined || isEpochDay(date) ? undefined : date;
}

/** `2024-06-15` — for sidecars and `<time datetime>`. */
export function formatIsoDay(date: Date): string {
  return formatDate(date, 'YYYY-MM-DD');
}

/** Replace YYYY, MM, and DD in `format` with the date's written values. */
export function formatDate(date: Date, format: string): string {
  return format
    .replace('YYYY', String(date.getUTCFullYear()).padStart(4, '0'))
    .replace('MM', String(date.getUTCMonth() + 1).padStart(2, '0'))
    .replace('DD', String(date.getUTCDate()).padStart(2, '0'));
}

/** `15 June 2024` */
export function formatReadable(date: Date): string {
  return `${String(date.getUTCDate())} ${MONTHS[date.getUTCMonth()] ?? ''} ${String(date.getUTCFullYear())}`;
}

/** `Sat, 15 Jun 2024 00:00:00 GMT` — the RFC 822 form RSS 2.0 requires. */
export function formatRfc822(date: Date): string {
  return date.toUTCString();
}
