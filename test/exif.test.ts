import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { resolve } from 'node:path';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import sharp, { type Sharp } from 'sharp';
import {
  exifSummaryMessage,
  exifWarningAfterMerge,
  exifListMessage,
  formatShutterSpeed,
  readExif,
} from '../src/exif.js';
import { renderMessage } from '../src/messages.js';
import type { ExifWarning } from '../src/exif.js';

describe('exifListMessage', () => {
  it('gives no message when no photo is missing EXIF data', () => {
    expect(exifListMessage([])).toBeUndefined();
  });

  it('formats a single warning', () => {
    const warnings: ExifWarning[] = [
      {
        filePath: '/photos/mono/rain.jpg',
        issues: ['no date', 'no lens info'],
      },
    ];
    const result = renderMessage(exifListMessage(warnings)!);
    expect(result).toContain('1 photo');
    expect(result).toContain('/photos/mono/rain.jpg');
    expect(result).toContain('no date, no lens info');
    expect(result).toContain('sidecar YAML');
  });

  it('formats multiple warnings with correct plural', () => {
    const warnings: ExifWarning[] = [
      { filePath: '/photos/a.jpg', issues: ['no date'] },
      { filePath: '/photos/b.jpg', issues: ['corrupt EXIF'] },
    ];
    const result = renderMessage(exifListMessage(warnings)!);
    expect(result).toContain('2 photos');
  });

  it('shows paths relative to the project when given', () => {
    const result = renderMessage(
      exifListMessage(
        [
          {
            filePath: '/home/me/site/content/photos/a.jpg',
            issues: ['no date'],
          },
        ],
        '/home/me',
      )!,
    );
    expect(result).toContain('  - site/content/photos/a.jpg (no date)');
    expect(result).not.toContain('/home/me');
  });
});

describe('exifSummaryMessage', () => {
  it('sums up the photos, with the command for the list on a second line', () => {
    expect(renderMessage(exifSummaryMessage(91))).toBe(
      '⚠ 91 photos with incomplete EXIF data (missing camera, lens or date).\n' +
        '  List them with: `npm run build -- --with-warnings`.',
    );
  });

  it('says "photo" for one', () => {
    expect(renderMessage(exifSummaryMessage(1))).toMatch(
      /^⚠ 1 photo with incomplete/u,
    );
  });
});

describe('formatShutterSpeed', () => {
  it('formats fractional seconds as 1/N', () => {
    expect(formatShutterSpeed(1 / 250)).toBe('1/250');
    expect(formatShutterSpeed(1 / 125)).toBe('1/125');
    expect(formatShutterSpeed(1 / 60)).toBe('1/60');
    expect(formatShutterSpeed(1 / 1000)).toBe('1/1000');
  });

  // Templates add the "s" (obscura-yai2)
  it('formats one second and longer without a unit, rounded', () => {
    expect(formatShutterSpeed(1)).toBe('1');
    expect(formatShutterSpeed(1.3)).toBe('1.3');
    expect(formatShutterSpeed(2.50000009999998)).toBe('2.5');
    expect(formatShutterSpeed(30)).toBe('30');
  });

  it('rounds fractional denominators', () => {
    // 1/3 ≈ 0.333... should round to 1/3
    expect(formatShutterSpeed(0.333333)).toBe('1/3');
  });

  it('handles 1/2 second', () => {
    expect(formatShutterSpeed(0.5)).toBe('1/2');
  });

  it.each([
    [0.8, '0.8'],
    [1 / 1.3, '0.77'],
    [0.6, '0.6'],
    [0.4, '0.4'],
    [0.3, '0.3'],
    [0.999999, '1'],
  ])(
    'formats %d s, which is no 1/N, as a decimal (obscura-70m2)',
    (s, text) => {
      expect(formatShutterSpeed(s)).toBe(text);
    },
  );

  it.each([
    [0.2500001, '1/4'],
    [0.2, '1/5'],
    [1 / 6.4, '1/6'],
    [1 / 12.5, '1/13'],
  ])('keeps %d s as a fraction', (s, text) => {
    expect(formatShutterSpeed(s)).toBe(text);
  });

  // EXIF 0/1, 0/0 and 1/0: the exposure time is unknown (obscura-3hqv)
  it.each([0, NaN, Infinity, -1])('gives nothing for %d', (s) => {
    expect(formatShutterSpeed(s)).toBeUndefined();
  });
});

describe('readExif', () => {
  let dir: string;
  let withExifPath: string;
  let leicaPath: string;
  let noExifPath: string;

  beforeAll(async () => {
    dir = await mkdtemp(resolve(tmpdir(), 'obscura-exif-'));
    withExifPath = resolve(dir, 'with-exif.jpg');
    leicaPath = resolve(dir, 'leica.jpg');
    noExifPath = resolve(dir, 'no-exif.jpg');

    const base = () =>
      sharp({
        create: { width: 8, height: 8, channels: 3, background: '#888888' },
      });

    await writeFile(
      withExifPath,
      await base()
        .withExif({
          IFD0: { Make: 'NIKON', Model: 'NIKON D850', Artist: 'Jens' },
          IFD2: {
            DateTimeOriginal: '2024:06:01 12:34:56',
            LensModel: '35mm f/1.8',
            ISOSpeedRatings: '400',
            FNumber: '2.8',
            FocalLength: '35',
            ExposureTime: '0.004',
          },
        })
        .jpeg()
        .toBuffer(),
    );
    await writeFile(noExifPath, await base().jpeg().toBuffer());
    await writeFile(
      leicaPath,
      await base()
        .withExif({
          IFD0: { Make: 'LEICA CAMERA AG', Model: 'LEICA Q2' },
          IFD2: { LensModel: '28.0 mm' },
        })
        .jpeg()
        .toBuffer(),
    );
  }, 30_000);

  // New sidecars keep the camera's own text; names are tidied when shown
  // (obscura-3ui8), so a mistake in the tidying never ends up in files.
  it('keeps the make, model and lens as the camera wrote them', async () => {
    const result = await readExif(leicaPath);
    expect(result.data.camera).toBe('LEICA CAMERA AG LEICA Q2');
    expect(result.data.lens).toBe('28.0 mm');
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('reads EXIF fields from a real file on disk', async () => {
    const result = await readExif(withExifPath);
    expect(result.warning).toBeUndefined();
    expect(result.data.camera).toBe('NIKON D850');
    expect(result.data.lens).toBe('35mm f/1.8');
    expect(result.data.iso).toBe(400);
    expect(result.data.aperture).toBe(2.8);
    expect(result.data.focal_length).toBe(35);
    expect(result.data.shutter_speed).toBe('1/250');
    expect(result.data.photographer).toBe('Jens');
    expect(result.data.date?.getUTCFullYear()).toBe(2024);
  });

  const photo = (): Sharp =>
    sharp({
      create: { width: 8, height: 8, channels: 3, background: '#888888' },
    });

  // WebP was "corrupt EXIF" with exifr (ADR-024)
  it.each(['jpeg', 'png', 'webp'] as const)(
    'reads %s files',
    async (format) => {
      const path = resolve(dir, `format.${format}`);
      await photo()
        .withExif({
          IFD0: { Make: 'FUJIFILM', Model: 'X-T4' },
          IFD2: {
            DateTimeOriginal: '2024:06:01 23:30:00',
            LensModel: 'XF23mm',
          },
        })
        .toFormat(format)
        .toFile(path);
      const result = await readExif(path);
      expect(result.warning).toBeUndefined();
      expect(result.data).toEqual({
        camera: 'FUJIFILM X-T4',
        lens: 'XF23mm',
        date: new Date('2024-06-01T23:30:00Z'),
      });
    },
  );

  it('takes the digitized date when the original one is missing', async () => {
    const path = resolve(dir, 'digitized.jpg');
    await photo()
      .withExif({
        IFD0: { Model: 'X' },
        IFD2: {
          DateTimeOriginal: '0000:00:00 00:00:00',
          DateTimeDigitized: '2024:06:02 10:00:00',
        },
      })
      .jpeg()
      .toFile(path);
    const { data } = await readExif(path);
    expect(data.date).toEqual(new Date('2024-06-02T10:00:00Z'));
  });

  it('does not count tags it has no use for as EXIF data', async () => {
    const path = resolve(dir, 'orientation.webp');
    await photo().withMetadata({ orientation: 1 }).webp().toFile(path);
    const result = await readExif(path);
    expect(result.data).toEqual({});
    expect(result.warning?.issues).toEqual(['no EXIF data']);
  });

  it('calls a file that is no image corrupt', async () => {
    const path = resolve(dir, 'text.jpg');
    await writeFile(path, 'not an image');
    const result = await readExif(path);
    expect(result.warning?.issues).toEqual(['corrupt EXIF']);
  });

  it('survives a text tag that holds numbers', async () => {
    const path = resolve(dir, 'wrong-type.jpg');
    const file = await photo()
      .withExif({ IFD0: { Make: 'FUJIFILM', Model: 'X-T4' } })
      .jpeg()
      .toBuffer();
    // The entry for Make (0x010f), little-endian: type 2 (text) becomes 3
    const make = file.indexOf(Buffer.from([0x0f, 0x01, 0x02, 0x00]));
    expect(make).toBeGreaterThan(0);
    file[make + 2] = 3;
    await writeFile(path, file);
    expect((await readExif(path)).data).toEqual({ camera: 'X-T4' });
  });

  describe('GPS positions (obscura-0fku)', () => {
    const withPosition = async (
      name: string,
      [latRef, lat, lonRef, lon]: readonly [string, string, string, string],
    ): Promise<string> => {
      const path = resolve(dir, `gps-${name}.jpg`);
      await photo()
        .withExif({
          IFD0: { Model: 'X' },
          IFD3: {
            GPSLatitudeRef: latRef,
            GPSLatitude: lat,
            GPSLongitudeRef: lonRef,
            GPSLongitude: lon,
          },
        })
        .jpeg()
        .toFile(path);
      return path;
    };
    const LAT = '52/1 30/1 2999/100';
    const LON = '13/1 24/1 0/1';

    it('are not read unless asked for', async () => {
      const path = await withPosition('off', ['N', LAT, 'E', LON]);
      expect((await readExif(path)).data).toEqual({ camera: 'X' });
      expect((await readExif(path, { gps: false })).data).toEqual({
        camera: 'X',
      });
    });

    it.each([
      ['N', 'E', 52.508331, 13.4],
      ['N', 'W', 52.508331, -13.4],
      ['S', 'E', -52.508331, 13.4],
      ['S', 'W', -52.508331, -13.4],
    ])('are decimal, to 6 places: %s %s', async (ns, ew, lat, lon) => {
      const path = await withPosition(ns + ew, [ns, LAT, ew, LON]);
      expect((await readExif(path, { gps: true })).data).toEqual({
        camera: 'X',
        gps_lat: lat,
        gps_lon: lon,
      });
    });

    it('may lie on the equator or the prime meridian', async () => {
      const path = await withPosition('meridian', [
        'N',
        LAT,
        'E',
        '0/1 0/1 0/1',
      ]);
      expect((await readExif(path, { gps: true })).data).toMatchObject({
        gps_lat: 52.508331,
        gps_lon: 0,
      });
    });

    it.each([
      ['0/0', '0/0 0/0 0/0', LON],
      ['1/0', LAT, '1/0 0/1 0/1'],
      ['out of range', '200/1 0/1 0/1', LON],
      // Written by some cameras without a fix
      ['both zero', '0/1 0/1 0/1', '0/1 0/1 0/1'],
    ])('are left out when unusable: %s', async (name, lat, lon) => {
      const path = await withPosition(name.replace('/', '-'), [
        'N',
        lat,
        'E',
        lon,
      ]);
      expect((await readExif(path, { gps: true })).data).toEqual({
        camera: 'X',
      });
    });
  });

  it('leaves out an exposure time of 0 (obscura-3hqv)', async () => {
    const path = resolve(dir, 'zero-exposure.jpg');
    await sharp({
      create: { width: 8, height: 8, channels: 3, background: '#888888' },
    })
      .withExif({ IFD0: { Model: 'X' }, IFD2: { ExposureTime: '0/1' } })
      .jpeg()
      .toFile(path);
    const result = await readExif(path);
    expect(result.data.camera).toBe('X');
    expect(result.data).not.toHaveProperty('shutter_speed');
  });

  // 0 or a broken fraction (obscura-x9iw)
  it.each(['0/1', '0/0', '1/0'])(
    'leaves out aperture and focal length %s and ISO 0',
    async (value) => {
      const path = resolve(dir, `unknown-${value.replace('/', '-')}.jpg`);
      await sharp({
        create: { width: 8, height: 8, channels: 3, background: '#888888' },
      })
        .withExif({
          IFD0: { Model: 'X' },
          IFD2: { FNumber: value, FocalLength: value, ISOSpeedRatings: '0' },
        })
        .jpeg()
        .toFile(path);
      const result = await readExif(path);
      expect(result.data).toEqual({ camera: 'X' });
    },
  );

  it('warns without throwing when a file has no EXIF', async () => {
    const result = await readExif(noExifPath);
    expect(result.data).toEqual({});
    expect(result.warning?.issues).toContain('no EXIF data');
  });

  it('warns without throwing when the file does not exist', async () => {
    const result = await readExif(resolve(dir, 'nope.jpg'));
    expect(result.data).toEqual({});
    expect(result.warning?.issues).toContain('corrupt EXIF');
  });
});

describe('exifWarningAfterMerge', () => {
  const date = new Date('2024-05-01T00:00:00Z');
  const full = { date, camera: 'Test Cam', lens: 'Test Lens' };

  it('drops the warning when the sidecar fills the lens', () => {
    expect(
      exifWarningAfterMerge(
        'a.jpg',
        { filePath: 'a.jpg', issues: ['no lens info'] },
        full,
      ),
    ).toBeUndefined();
  });

  it('lists what is still missing after the merge', () => {
    expect(
      exifWarningAfterMerge(
        'a.jpg',
        {
          filePath: 'a.jpg',
          issues: ['no date', 'no camera info', 'no lens info'],
        },
        { camera: 'X' },
      ),
    ).toEqual({ filePath: 'a.jpg', issues: ['no date', 'no lens info'] });
  });

  it('keeps the no EXIF data label while anything is missing', () => {
    expect(
      exifWarningAfterMerge(
        'a.jpg',
        { filePath: 'a.jpg', issues: ['no EXIF data'] },
        { date },
      ),
    ).toEqual({ filePath: 'a.jpg', issues: ['no EXIF data'] });
  });

  it('drops a corrupt EXIF warning once the sidecar fills everything', () => {
    expect(
      exifWarningAfterMerge(
        'a.jpg',
        { filePath: 'a.jpg', issues: ['corrupt EXIF'] },
        full,
      ),
    ).toBeUndefined();
  });

  it('gives no warning for a complete file', () => {
    expect(exifWarningAfterMerge('a.jpg', undefined, full)).toBeUndefined();
  });
});
