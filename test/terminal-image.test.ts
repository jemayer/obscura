import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import {
  fitImage,
  halfBlockLines,
  itermImage,
  KITTY_DELETE_ALL,
  kittyDelete,
  kittyPlaceholderLines,
  kittyTransmit,
  loadPreviewImage,
  rgbTo256,
} from '../src/terminal/image.js';
import { KITTY_DIACRITICS } from '../src/terminal/kitty-diacritics.js';

const BOX = { cols: 60, rows: 20 };

describe('fitImage', () => {
  it('fits a 3:2 landscape to the full box with 2:1 cells', () => {
    expect(fitImage(1500, 1000, BOX, 2)).toEqual({ cols: 60, rows: 20 });
  });

  it('fits a 2:3 portrait by height', () => {
    expect(fitImage(1000, 1500, BOX, 2)).toEqual({ cols: 27, rows: 20 });
  });

  it('fits a 4:1 panorama by width', () => {
    expect(fitImage(1600, 400, BOX, 2)).toEqual({ cols: 60, rows: 8 });
  });

  it('uses the measured cell ratio', () => {
    expect(fitImage(1000, 1000, BOX, 2.2)).toEqual({ cols: 44, rows: 20 });
  });

  it('never goes below one cell', () => {
    expect(fitImage(10000, 1, BOX, 2)).toEqual({ cols: 60, rows: 1 });
  });
});

describe('Kitty graphics', () => {
  it('transmits in chunks of at most 4096 base64 characters', () => {
    const png = Buffer.alloc(9000, 7);
    const out = kittyTransmit(png, 1000, { cols: 3, rows: 2 });
    const chunks = out.split('\x1b\\').filter((c) => c !== '');
    expect(chunks.length).toBe(Math.ceil(png.toString('base64').length / 4096));
    expect(
      chunks[0]?.startsWith('\x1b_Ga=T,f=100,t=d,i=1000,q=2,U=1,c=3,r=2,m=1;'),
    ).toBe(true);
    expect(chunks.at(-1)?.startsWith('\x1b_Gm=0;')).toBe(true);
    for (const chunk of chunks) {
      expect(chunk.slice(chunk.indexOf(';') + 1).length).toBeLessThanOrEqual(
        4096,
      );
    }
  });

  it('writes placeholder lines with the image id as foreground colour', () => {
    const d = (n: number): string => String.fromCodePoint(KITTY_DIACRITICS[n]!);
    const cell = '\u{10EEEE}';
    expect(kittyPlaceholderLines(1000, { cols: 3, rows: 2 })).toEqual([
      `\x1b[38;2;0;3;232m${cell}${d(0)}${d(0)}${cell}${cell}\x1b[39m`,
      `\x1b[38;2;0;3;232m${cell}${d(1)}${d(0)}${cell}${cell}\x1b[39m`,
    ]);
  });

  it('deletes one image by id quietly', () => {
    expect(kittyDelete(1000)).toBe('\x1b_Ga=d,d=I,i=1000,q=2\x1b\\');
  });

  it('deletes all images quietly', () => {
    expect(KITTY_DELETE_ALL).toBe('\x1b_Ga=d,d=A,q=2\x1b\\');
  });
});

describe('iTerm2 inline images', () => {
  it('sizes the image in cells', () => {
    const out = itermImage(Buffer.from('png'), { cols: 30, rows: 10 });
    expect(out).toBe(
      `\x1b]1337;File=inline=1;width=30;height=10;preserveAspectRatio=1:${Buffer.from('png').toString('base64')}\x07`,
    );
  });
});

describe('half blocks', () => {
  let dir: string;
  let photo: string;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'obscura-halfblock-'));
    photo = join(dir, 'p.png');
    await sharp({
      create: { width: 40, height: 20, channels: 3, background: '#ff0000' },
    })
      .png()
      .toFile(photo);
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('draws rows × cols upper half blocks in 24-bit colour', async () => {
    const lines = await halfBlockLines(
      photo,
      { cols: 4, rows: 2 },
      'truecolor',
    );
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line.match(/▀/gu)).toHaveLength(4);
      expect(line).toContain('\x1b[38;2;255;0;0m');
      expect(line.endsWith('\x1b[0m')).toBe(true);
    }
  });

  it('uses the 256-colour palette when asked', async () => {
    const lines = await halfBlockLines(photo, { cols: 4, rows: 2 }, '256');
    expect(lines[0]).toContain('\x1b[38;5;196m');
    expect(lines[0]).toContain('\x1b[48;5;196m');
  });

  it('reports the oriented size and a PNG for previews', async () => {
    const image = await loadPreviewImage(photo, 20);
    expect(image).toMatchObject({ width: 40, height: 20 });
    expect(image.png.subarray(1, 4).toString()).toBe('PNG');
  });
});

describe('rgbTo256', () => {
  it('maps pure red into the colour cube', () => {
    expect(rgbTo256(255, 0, 0)).toBe(196);
  });

  it('maps greys onto the grey ramp', () => {
    const grey = rgbTo256(128, 128, 128);
    expect(grey).toBeGreaterThanOrEqual(232);
    expect(grey).toBeLessThanOrEqual(255);
  });
});
