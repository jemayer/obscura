import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { mergeMetadata } from '../src/metadata.js';
import { parseListed } from '../src/sidecar-values.js';
import type { ExifData } from '../src/types.js';
import {
  buildFixtureWithTheme,
  removeWorkDir,
  type FixtureBuild,
} from './helpers/themes.js';

describe('mergeMetadata', () => {
  it('tidies camera and lens names from EXIF', () => {
    const result = mergeMetadata(
      { camera: 'LEICA CAMERA AG LEICA Q2', lens: '28.0 mm' },
      undefined,
    );
    expect(result.camera).toBe('LEICA Q2');
    expect(result.lens).toBe('28 mm');
  });

  it('tidies camera and lens names stored by older builds', () => {
    const result = mergeMetadata(
      {},
      {
        camera: 'RICOH IMAGING COMPANY, LTD. RICOH GR III',
        lens: '58.0 mm',
      },
    );
    expect(result.camera).toBe('RICOH GR III');
    expect(result.lens).toBe('58 mm');
  });

  const baseExif: ExifData = {
    date: new Date('2024-06-15'),
    camera: 'Canon EOS R5',
    lens: 'RF 50mm f/1.2L',
    gps_lat: 52.52,
    gps_lon: 13.405,
  };

  it('returns EXIF data when no sidecar is provided', () => {
    const result = mergeMetadata(baseExif, undefined);
    expect(result.date).toEqual(baseExif.date);
    expect(result.camera).toBe('Canon EOS R5');
    expect(result.lens).toBe('RF 50mm f/1.2L');
    expect(result.gps_lat).toBe(52.52);
    expect(result.title).toBe('');
    expect(result.location).toBe('');
    expect(result.caption).toBe('');
    expect(result.tags).toEqual([]);
  });

  it('uses sidecar values when no EXIF is available', () => {
    const emptyExif: ExifData = {};
    const sidecar = {
      title: 'Berlin Sunset',
      date: '2024-07-01',
      camera: 'Leica M10',
      lens: 'Summilux 35mm',
      location: 'Berlin, Germany',
      caption: 'A beautiful sunset',
      tags: ['sunset', 'berlin'],
    };
    const result = mergeMetadata(emptyExif, sidecar);
    expect(result.title).toBe('Berlin Sunset');
    expect(result.camera).toBe('Leica M10');
    expect(result.lens).toBe('Summilux 35mm');
    expect(result.location).toBe('Berlin, Germany');
    expect(result.caption).toBe('A beautiful sunset');
    expect(result.tags).toEqual(['sunset', 'berlin']);
    expect(result.date).toEqual(new Date('2024-07-01'));
  });

  it('sidecar wins on conflict', () => {
    const sidecar = {
      title: 'Overridden Title',
      camera: 'Leica M10',
      date: '2025-01-01',
    };
    const result = mergeMetadata(baseExif, sidecar);
    expect(result.camera).toBe('Leica M10');
    expect(result.date).toEqual(new Date('2025-01-01'));
    // EXIF lens should still be present (no sidecar override)
    expect(result.lens).toBe('RF 50mm f/1.2L');
  });

  it('empty sidecar fields do not override EXIF values', () => {
    const sidecar = {
      title: 'Photo',
      camera: '', // empty string should not override
      lens: '',
    };
    const result = mergeMetadata(baseExif, sidecar);
    // nonEmpty('') returns undefined, so EXIF camera should win
    expect(result.camera).toBe('Canon EOS R5');
    expect(result.lens).toBe('RF 50mm f/1.2L');
  });

  it('keeps the written day of a sidecar date that includes a timezone', () => {
    // Older sidecars (or PR #5's format) may hold a full timestamp; the day as
    // written wins over any conversion (ADR-017).
    const result = mergeMetadata(baseExif, {
      title: 'Photo',
      date: '2026-11-24T23:30:00-05:00',
    });
    expect(result.date?.toISOString()).toBe('2026-11-24T23:30:00.000Z');
  });

  it('handles GPS from sidecar overriding EXIF', () => {
    const sidecar = {
      title: 'Photo',
      gps_lat: 48.856,
      gps_lon: 2.352,
    };
    const result = mergeMetadata(baseExif, sidecar);
    expect(result.gps_lat).toBe(48.856);
    expect(result.gps_lon).toBe(2.352);
  });

  it('treats Unix epoch date (1 Jan 1970) from EXIF as missing', () => {
    const epochExif: ExifData = {
      date: new Date('1970-01-01T00:00:00.000Z'),
      camera: 'Canon EOS R5',
    };
    const result = mergeMetadata(epochExif, undefined);
    expect(result.date).toBeUndefined();
    expect(result.camera).toBe('Canon EOS R5');
  });

  it('treats Unix epoch date (1 Jan 1970) from sidecar as missing', () => {
    const emptyExif: ExifData = {};
    const sidecar = {
      title: 'Photo',
      date: '1970-01-01',
    };
    const result = mergeMetadata(emptyExif, sidecar);
    expect(result.date).toBeUndefined();
  });

  it('treats Unix epoch Date object from sidecar as missing', () => {
    const emptyExif: ExifData = {};
    const sidecar = {
      title: 'Photo',
      date: new Date('1970-01-01T00:00:00.000Z'),
    };
    const result = mergeMetadata(emptyExif, sidecar);
    expect(result.date).toBeUndefined();
  });

  it('does not filter non-epoch dates from 1970', () => {
    const exif: ExifData = {
      date: new Date('1970-06-15'),
    };
    const result = mergeMetadata(exif, undefined);
    expect(result.date).toEqual(new Date('1970-06-15'));
  });

  it('passes through focal_length, ISO, aperture, and shutter_speed from EXIF', () => {
    const exif: ExifData = {
      focal_length: 50,
      iso: 400,
      aperture: 2.8,
      shutter_speed: '1/250',
    };
    const result = mergeMetadata(exif, undefined);
    expect(result.focal_length).toBe(50);
    expect(result.iso).toBe(400);
    expect(result.aperture).toBe(2.8);
    expect(result.shutter_speed).toBe('1/250');
  });

  it('sidecar overrides focal_length, ISO, aperture, and shutter_speed', () => {
    const exif: ExifData = {
      focal_length: 50,
      iso: 400,
      aperture: 2.8,
      shutter_speed: '1/250',
    };
    const sidecar = {
      title: 'Photo',
      focal_length: 85,
      iso: 800,
      aperture: 4,
      shutter_speed: '1/500',
    };
    const result = mergeMetadata(exif, sidecar);
    expect(result.focal_length).toBe(85);
    expect(result.iso).toBe(800);
    expect(result.aperture).toBe(4);
    expect(result.shutter_speed).toBe('1/500');
  });

  it('empty shutter_speed in sidecar does not override EXIF', () => {
    const exif: ExifData = {
      shutter_speed: '1/250',
    };
    const sidecar = {
      title: 'Photo',
      shutter_speed: '',
    };
    const result = mergeMetadata(exif, sidecar);
    expect(result.shutter_speed).toBe('1/250');
  });

  // -- License merging --

  it('defaults to all-rights-reserved when no sidecar and no explicit default', () => {
    const result = mergeMetadata(baseExif, undefined);
    expect(result.license).toBe('all-rights-reserved');
  });

  it('uses the provided default license when no sidecar license', () => {
    const result = mergeMetadata(baseExif, undefined, 'CC-BY-4.0');
    expect(result.license).toBe('CC-BY-4.0');
  });

  it('uses the provided default license when sidecar has no license field', () => {
    const sidecar = { title: 'Photo' };
    const result = mergeMetadata(baseExif, sidecar, 'CC-BY-SA-4.0');
    expect(result.license).toBe('CC-BY-SA-4.0');
  });

  it('sidecar license overrides default license', () => {
    const sidecar = { title: 'Photo', license: 'CC0-1.0' };
    const result = mergeMetadata(baseExif, sidecar, 'all-rights-reserved');
    expect(result.license).toBe('CC0-1.0');
  });

  it('empty sidecar license does not override default', () => {
    const sidecar = { title: 'Photo', license: '' };
    const result = mergeMetadata(baseExif, sidecar, 'CC-BY-4.0');
    expect(result.license).toBe('CC-BY-4.0');
  });

  it('supports custom freeform license text in sidecar', () => {
    const sidecar = {
      title: 'Photo',
      license: 'Licensed under my special terms',
    };
    const result = mergeMetadata(baseExif, sidecar);
    expect(result.license).toBe('Licensed under my special terms');
  });

  // -- Photographer merging --

  it('defaults to empty photographer when no sidecar, no EXIF, no default', () => {
    const result = mergeMetadata(baseExif, undefined);
    expect(result.photographer).toBe('');
  });

  it('uses the provided default photographer when no sidecar and no EXIF', () => {
    const result = mergeMetadata(
      baseExif,
      undefined,
      'all-rights-reserved',
      'Jane Doe',
    );
    expect(result.photographer).toBe('Jane Doe');
  });

  it('uses EXIF photographer over default', () => {
    const exifWithArtist: ExifData = {
      ...baseExif,
      photographer: 'EXIF Artist',
    };
    const result = mergeMetadata(
      exifWithArtist,
      undefined,
      'all-rights-reserved',
      'Default Name',
    );
    expect(result.photographer).toBe('EXIF Artist');
  });

  it('sidecar photographer overrides EXIF and default', () => {
    const exifWithArtist: ExifData = {
      ...baseExif,
      photographer: 'EXIF Artist',
    };
    const sidecar = { title: 'Photo', photographer: 'Sidecar Name' };
    const result = mergeMetadata(
      exifWithArtist,
      sidecar,
      'all-rights-reserved',
      'Default Name',
    );
    expect(result.photographer).toBe('Sidecar Name');
  });

  it('empty sidecar photographer does not override EXIF or default', () => {
    const exifWithArtist: ExifData = {
      ...baseExif,
      photographer: 'EXIF Artist',
    };
    const sidecar = { title: 'Photo', photographer: '' };
    const result = mergeMetadata(
      exifWithArtist,
      sidecar,
      'all-rights-reserved',
      'Default Name',
    );
    expect(result.photographer).toBe('EXIF Artist');
  });

  it('falls back to default photographer when sidecar has no photographer and EXIF has none', () => {
    const sidecar = { title: 'Photo' };
    const result = mergeMetadata(
      baseExif,
      sidecar,
      'all-rights-reserved',
      'Site Owner',
    );
    expect(result.photographer).toBe('Site Owner');
  });
});

describe('sidecar values YAML reads as numbers (obscura-c51x)', () => {
  it('arrive as text', () => {
    const result = mergeMetadata(
      {},
      {
        title: 1984,
        caption: 42,
        location: 10115,
        photographer: 7,
        tags: [2024, 'berlin', 3.5],
      },
    );
    expect(result.title).toBe('1984');
    expect(result.caption).toBe('42');
    expect(result.location).toBe('10115');
    expect(result.photographer).toBe('7');
    expect(result.tags).toEqual(['2024', 'berlin', '3.5']);
  });

  it('arrive as text for camera, lens, shutter speed and license (obscura-m1r2)', () => {
    const result = mergeMetadata(
      {},
      { camera: 5, lens: 50, shutter_speed: 2, license: 4 },
    );
    expect(result.camera).toBe('5');
    expect(result.lens).toBe('50');
    expect(result.shutter_speed).toBe('2');
    expect(result.license).toBe('4');
  });

  it('count blank values as missing', () => {
    const result = mergeMetadata(
      { camera: 'EXIF Cam', lens: 'EXIF Lens' },
      {
        camera: '  ',
        lens: '   ',
        license: ' ',
        photographer: ' ',
        shutter_speed: ' ',
      },
      'CC-BY-4.0',
      'Site Owner',
    );
    expect(result.camera).toBe('EXIF Cam');
    expect(result.lens).toBe('EXIF Lens');
    expect(result.license).toBe('CC-BY-4.0');
    expect(result.photographer).toBe('Site Owner');
    expect(result.shutter_speed).toBeUndefined();
  });

  it('ignores lists and maps', () => {
    const result = mergeMetadata({}, { lens: ['a', 'b'], camera: { x: 1 } });
    expect(result.camera).toBeUndefined();
    expect(result.lens).toBeUndefined();
  });

  describe('in a build', () => {
    let site: FixtureBuild;

    beforeAll(async () => {
      site = await buildFixtureWithTheme('editorial', {
        prepare: async (workDir) => {
          const sidecar = resolve(
            workDir,
            'site/content/photos/test-gallery/test-photo.yaml',
          );
          const yaml = await readFile(sidecar, 'utf8');
          await writeFile(
            sidecar,
            yaml
              .replace(/^title: .*$/mu, 'title: 1984')
              .replace(/^camera: .*$/mu, 'camera: 5\nlens: 50')
              .replace(/^ {2}- test$/mu, '  - 2024'),
          );
        },
      });
    }, 120_000);

    afterAll(async () => {
      await removeWorkDir(site.workDir);
    });

    it('builds, with a page for the numeric tag and a numeric lens', () => {
      expect(site.result.success).toBe(true);
      expect(existsSync(resolve(site.distDir, 'tags/2024/index.html'))).toBe(
        true,
      );
    });

    it('shows the numeric camera and lens on the photo page', async () => {
      const page = readdirSync(site.distDir, { recursive: true })
        .map(String)
        .find((f) => /test-photo[\\/]index\.html$/u.test(f));
      expect(page).toBeDefined();
      const html = await readFile(resolve(site.distDir, page ?? ''), 'utf8');
      expect(html).toContain('<span class="photo-meta__value">5</span>');
      expect(html).toContain('<span class="photo-meta__value">50</span>');
    });
  });
});

// listed: false in a sidecar hides the photo from every list (obscura-cgf1)
describe('listed in the sidecar', () => {
  it('hides a photo only for listed: false', () => {
    expect(mergeMetadata({}, { listed: false }).listed).toBe(false);
    expect(mergeMetadata({}, { listed: true }).listed).toBeUndefined();
    expect(mergeMetadata({}, {}).listed).toBeUndefined();
    expect(mergeMetadata({}, undefined).listed).toBeUndefined();
    expect(mergeMetadata({}, { listed: null }).listed).toBeUndefined();
    expect(mergeMetadata({}, { listed: 'false' }).listed).toBeUndefined();
  });

  it('tells a valid listed value from an invalid one', () => {
    expect(parseListed(undefined)).toBe(true);
    // listed: with no value is YAML null: stays listed, but warns
    expect(parseListed(null)).toBe('invalid');
    expect(parseListed(true)).toBe(true);
    expect(parseListed(false)).toBe(false);
    expect(parseListed('false')).toBe('invalid');
    expect(parseListed('no')).toBe('invalid');
    expect(parseListed(0)).toBe('invalid');
  });
});
