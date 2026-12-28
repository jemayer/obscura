import { describe, it, expect } from 'vitest';
import { resolve } from 'node:path';
import {
  formatDate,
  formatIsoDay,
  formatReadable,
  formatRfc822,
  isEpochDay,
  parseContentDate,
  parsePhotoDate,
} from '../src/dates.js';
import { createRenderingEngine } from '../src/rendering.js';
import type { SiteConfig } from '../src/types.js';
import {
  TIMEZONES,
  restoreTimezoneAfterEach,
  useTimezone,
} from './timezones.js';

restoreTimezoneAfterEach();

describe('parseContentDate', () => {
  it.each(TIMEZONES)('keeps the written day and time (TZ=%s)', (tz) => {
    useTimezone(tz);
    const cases: [string, string][] = [
      ['2024-06-15', '2024-06-15T00:00:00.000Z'],
      ['2024-06-15 23:30', '2024-06-15T23:30:00.000Z'],
      ['2024-06-15T00:30:00', '2024-06-15T00:30:00.000Z'],
      // EXIF text, as exifr returns it with reviveValues: false
      ['2024:06:15 23:30:00', '2024-06-15T23:30:00.000Z'],
      // Timezone suffixes are ignored: the written value wins (ADR-017).
      ['2026-11-24T23:30:00-05:00', '2026-11-24T23:30:00.000Z'],
      ['2026-11-24T00:30:00+09:00', '2026-11-24T00:30:00.000Z'],
      ['2024-06-15T12:00:00.000Z', '2024-06-15T12:00:00.000Z'],
      ['  2024-06-15  ', '2024-06-15T00:00:00.000Z'],
    ];
    for (const [input, expected] of cases) {
      expect(parseContentDate(input)?.toISOString(), input).toBe(expected);
    }
  });

  it.each(TIMEZONES)(
    'reads free-form text as the date it names (TZ=%s)',
    (tz) => {
      useTimezone(tz);
      expect(parseContentDate('June 15, 2024')?.toISOString()).toBe(
        '2024-06-15T00:00:00.000Z',
      );
    },
  );

  it('rejects empty, malformed, and impossible values', () => {
    for (const input of [
      '',
      '   ',
      'not a date',
      '0000:00:00 00:00:00',
      '2024-02-30',
      '2024-13-01',
      '2024-06-15 25:00',
    ]) {
      expect(parseContentDate(input), input).toBeUndefined();
    }
    expect(parseContentDate(undefined)).toBeUndefined();
    expect(parseContentDate(null)).toBeUndefined();
    expect(parseContentDate(20240615)).toBeUndefined();
    expect(parseContentDate(new Date(NaN))).toBeUndefined();
  });

  it('passes through a Date that already holds a content date', () => {
    const date = new Date('2024-06-15T00:00:00.000Z');
    expect(parseContentDate(date)).toBe(date);
  });
});

describe('parsePhotoDate', () => {
  it.each(TIMEZONES)(
    'treats the 1970-01-01 placeholder as missing (TZ=%s)',
    (tz) => {
      useTimezone(tz);
      expect(parsePhotoDate('1970-01-01')).toBeUndefined();
      expect(parsePhotoDate('1970:01:01 00:00:00')).toBeUndefined();
      expect(parsePhotoDate(new Date('1970-01-01T00:00:00Z'))).toBeUndefined();
      expect(isEpochDay(new Date('1970-01-01T23:59:59Z'))).toBe(true);
    },
  );

  it('keeps other dates in 1970', () => {
    expect(parsePhotoDate('1970-01-02')?.toISOString()).toBe(
      '1970-01-02T00:00:00.000Z',
    );
  });
});

describe('formatting', () => {
  // Late evening: one hour from the next day in UTC, so any local-time read
  // east of UTC would show 16 June.
  const evening = new Date('2024-06-15T23:30:00.000Z');

  it.each(TIMEZONES)('formats the written date (TZ=%s)', (tz) => {
    useTimezone(tz);
    expect(formatIsoDay(evening)).toBe('2024-06-15');
    expect(formatDate(evening, 'DD.MM.YYYY')).toBe('15.06.2024');
    expect(formatReadable(evening)).toBe('15 June 2024');
    expect(formatRfc822(evening)).toBe('Sat, 15 Jun 2024 23:30:00 GMT');
  });
});

describe('template date filters', () => {
  const config: SiteConfig = {
    base_url: 'https://example.com',
    base_path: '',
    title: 'Test',
    theme: 'editorial',
    language: 'en',
    recent_shots_count: 12,
    images: { breakpoints: [400], webp_quality: 85, max_dimension: 2400 },
    license: 'all-rights-reserved',
    gallery_default_layout: 'masonry',
    social_links: [],
    photo_display_fields: [],
    lightbox_display_fields: [],
    allow_config_edits: true,
  };
  const templates = resolve(
    import.meta.dirname,
    '..',
    'themes',
    'editorial',
    'templates',
  );

  it.each(TIMEZONES)('render content dates as written (TZ=%s)', (tz) => {
    useTimezone(tz);
    const { env } = createRenderingEngine(templates, config);
    const date = parseContentDate('2024-06-15');
    const render = (expr: string): string =>
      env.renderString(`{{ d | ${expr} }}`, { d: date });

    expect(render('dateformat')).toBe('2024-06-15');
    expect(render('dateformat("DD/MM/YYYY")')).toBe('15/06/2024');
    expect(render('datereadable')).toBe('15 June 2024');
    expect(render('isodate')).toBe('2024-06-15');
    expect(render('rfc822')).toBe('Sat, 15 Jun 2024 00:00:00 GMT');
  });

  it('render nothing for a missing date', () => {
    const { env } = createRenderingEngine(templates, config);
    for (const filter of ['dateformat', 'datereadable', 'isodate', 'rfc822']) {
      expect(env.renderString(`{{ d | ${filter} }}`, { d: undefined })).toBe(
        '',
      );
    }
  });
});
