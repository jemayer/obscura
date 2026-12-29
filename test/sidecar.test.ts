import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import sharp from 'sharp';
import { parse as parseYaml } from 'yaml';
import { generateSidecars } from '../src/sidecar.js';
import {
  TIMEZONES,
  restoreTimezoneAfterEach,
  useTimezone,
} from './timezones.js';

restoreTimezoneAfterEach();

/** An 8x8 JPEG, optionally carrying EXIF. */
async function writeJpeg(
  path: string,
  exif?: Record<string, Record<string, string>>,
): Promise<void> {
  let image = sharp({
    create: { width: 8, height: 8, channels: 3, background: '#888888' },
  });
  if (exif) image = image.withExif(exif);
  await writeFile(path, await image.jpeg().toBuffer());
}

describe('generateSidecars', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'obscura-sidecar-test-'));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('sets default title to "Untitled" in generated sidecar', async () => {
    await writeJpeg(resolve(tempDir, 'photo.jpg'));

    const result = await generateSidecars(tempDir, false);
    expect(result.generated).toEqual([resolve(tempDir, 'photo.yaml')]);

    const content = await readFile(resolve(tempDir, 'photo.yaml'), 'utf-8');
    expect(content).toContain('title: Untitled');
  });

  it('pre-fills the generated sidecar with EXIF data', async () => {
    await writeJpeg(resolve(tempDir, 'photo.jpg'), {
      IFD0: { Make: 'NIKON', Model: 'NIKON D850', Artist: 'Jane Doe' },
      IFD2: {
        // Midday, so the date is the same calendar day in every timezone.
        DateTimeOriginal: '2024:06:01 12:00:00',
        LensModel: '35mm f/1.8',
        ISOSpeedRatings: '400',
        FNumber: '2.8',
        FocalLength: '35',
        ExposureTime: '0.004',
      },
    });

    await generateSidecars(tempDir, false);

    const sidecar: unknown = parseYaml(
      await readFile(resolve(tempDir, 'photo.yaml'), 'utf-8'),
    );
    expect(sidecar).toMatchObject({
      title: 'Untitled',
      date: '2024-06-01',
      camera: 'NIKON D850',
      lens: '35mm f/1.8',
      iso: 400,
      aperture: 2.8,
      focal_length: 35,
      shutter_speed: '1/250',
      photographer: 'Jane Doe',
      location: '',
      caption: '',
      tags: [],
    });
  });

  // Cases from PR #6 (macintux): late evening and just after midnight, with and
  // without an EXIF offset. The sidecar must hold the day the camera recorded,
  // whatever timezone the build runs in (ADR-017).
  describe.each(TIMEZONES)('writes the EXIF calendar day (TZ=%s)', (tz) => {
    it.each([
      { DateTimeOriginal: '2026:11:24 23:30:00', OffsetTimeOriginal: '-05:00' },
      { DateTimeOriginal: '2026:11:24 00:30:00', OffsetTimeOriginal: '+09:00' },
      { DateTimeOriginal: '2026:11:24 23:59:59' },
      { DateTimeDigitized: '2026:11:24 00:00:01' },
    ])('%j', async (fields) => {
      useTimezone(tz);
      await writeJpeg(resolve(tempDir, 'photo.jpg'), { IFD2: fields });

      await generateSidecars(tempDir, false);

      const content = await readFile(resolve(tempDir, 'photo.yaml'), 'utf-8');
      expect(content).toMatch(/^date: 2026-11-24$/mu);
    });
  });

  it('never overwrites an existing sidecar', async () => {
    // A photographer's hand-written sidecar must survive every build, even
    // when the photo's EXIF would produce different values.
    await writeJpeg(resolve(tempDir, 'photo.jpg'), {
      IFD0: { Make: 'NIKON', Model: 'NIKON D850' },
    });
    const sidecarPath = resolve(tempDir, 'photo.yaml');
    const handWritten = `title: Red Umbrella
camera: My own label
caption: Written by hand.
tags:
  - moody
`;
    await writeFile(sidecarPath, handWritten, 'utf-8');

    const result = await generateSidecars(tempDir, false);

    expect(result.generated).toEqual([]);
    expect(await readFile(sidecarPath, 'utf-8')).toBe(handWritten);
  });

  it('only generates sidecars for photos that lack one', async () => {
    await writeJpeg(resolve(tempDir, 'old.jpg'));
    await writeJpeg(resolve(tempDir, 'new.jpg'));
    await writeFile(resolve(tempDir, 'old.yaml'), 'title: Kept\n', 'utf-8');

    const result = await generateSidecars(tempDir, false);

    expect(result.generated).toEqual([resolve(tempDir, 'new.yaml')]);
    expect(await readFile(resolve(tempDir, 'old.yaml'), 'utf-8')).toBe(
      'title: Kept\n',
    );
  });
});
