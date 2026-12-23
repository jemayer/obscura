import sharp from 'sharp';
import { KITTY_DIACRITICS } from './kitty-diacritics.js';

/**
 * Photo previews for the terminal: Kitty graphics with Unicode placeholders,
 * iTerm2 inline images, and coloured half blocks as the fallback (ADR-021).
 */

export interface CellBox {
  readonly cols: number;
  readonly rows: number;
}

export interface PreviewImage {
  readonly png: Buffer;
  /** Size of the photo as shown (EXIF orientation applied), in pixels. */
  readonly width: number;
  readonly height: number;
}

const ESC = '\x1b';
const KITTY_CHUNK = 4096;
const PLACEHOLDER = '\u{10EEEE}';

/**
 * The largest box of cells inside `box` that shows a `width × height` photo
 * undistorted, for cells `cellRatio` times taller than wide.
 */
export function fitImage(
  width: number,
  height: number,
  box: CellBox,
  cellRatio: number,
): CellBox {
  let cols = box.cols;
  let rows = Math.round((cols * height) / width / cellRatio);
  if (rows > box.rows) {
    rows = box.rows;
    cols = Math.round((rows * cellRatio * width) / height);
  }
  return {
    cols: Math.max(1, Math.min(cols, box.cols)),
    rows: Math.max(1, Math.min(rows, box.rows)),
  };
}

/** The photo, EXIF-rotated, as a PNG no larger than `maxPx` on either side. */
export async function loadPreviewImage(
  photoPath: string,
  maxPx = 800,
): Promise<PreviewImage> {
  const metadata = await sharp(photoPath).metadata();
  const png = await sharp(photoPath)
    .rotate()
    .resize({
      width: maxPx,
      height: maxPx,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .png()
    .toBuffer();
  return {
    png,
    width: metadata.autoOrient.width,
    height: metadata.autoOrient.height,
  };
}

/**
 * Transmits a PNG with Kitty's graphics protocol and creates a virtual
 * placement for Unicode placeholders (`U=1`) of `box` cells. `q=2` keeps the
 * terminal from answering.
 */
export function kittyTransmit(png: Buffer, id: number, box: CellBox): string {
  const data = png.toString('base64');
  let out = '';
  for (let i = 0; i < data.length; i += KITTY_CHUNK) {
    const more = i + KITTY_CHUNK < data.length ? 1 : 0;
    const head =
      i === 0
        ? `a=T,f=100,t=d,i=${String(id)},q=2,U=1,c=${String(box.cols)},r=${String(box.rows)},m=${String(more)}`
        : `m=${String(more)}`;
    out += `${ESC}_G${head};${data.slice(i, i + KITTY_CHUNK)}${ESC}\\`;
  }
  return out;
}

/**
 * Text lines that show image `id` where they are printed: one placeholder
 * character per cell, the image id in the foreground colour, row and column
 * of each line's first cell as diacritics (the rest follow implicitly).
 */
export function kittyPlaceholderLines(
  id: number,
  box: CellBox,
): readonly string[] {
  const colour = `${ESC}[38;2;${String((id >> 16) & 255)};${String((id >> 8) & 255)};${String(id & 255)}m`;
  const diacritic = (n: number): string =>
    String.fromCodePoint(KITTY_DIACRITICS[n] ?? KITTY_DIACRITICS[0] ?? 0x305);
  const lines: string[] = [];
  for (let row = 0; row < box.rows; row++) {
    lines.push(
      colour +
        PLACEHOLDER +
        diacritic(row) +
        diacritic(0) +
        PLACEHOLDER.repeat(box.cols - 1) +
        `${ESC}[39m`,
    );
  }
  return lines;
}

/** Deletes every image this program placed; sent on exit. */
export const KITTY_DELETE_ALL = `${ESC}_Ga=d,d=A,q=2${ESC}\\`;

/** iTerm2 inline image, drawn at the cursor, sized in cells. */
export function itermImage(png: Buffer, box: CellBox): string {
  return `${ESC}]1337;File=inline=1;width=${String(box.cols)};height=${String(box.rows)};preserveAspectRatio=1:${png.toString('base64')}\x07`;
}

/** Nearest colour in the xterm 256-colour palette. */
export function rgbTo256(r: number, g: number, b: number): number {
  if (r === g && g === b) {
    if (r < 8) return 16;
    if (r > 248) return 231;
    return Math.round(((r - 8) / 247) * 24) + 232;
  }
  const level = (v: number): number => Math.round((v / 255) * 5);
  return 16 + 36 * level(r) + 6 * level(g) + level(b);
}

/**
 * The photo as `box.rows` lines of `box.cols` upper half blocks: foreground
 * is the upper pixel, background the lower one. `box` comes from `fitImage`,
 * so stretching to it keeps the proportions.
 */
export async function halfBlockLines(
  photoPath: string,
  box: CellBox,
  depth: 'truecolor' | '256',
): Promise<readonly string[]> {
  const { data, info } = await sharp(photoPath)
    .rotate()
    .resize(box.cols, box.rows * 2, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixel = (x: number, y: number): readonly [number, number, number] => {
    const i = (y * info.width + x) * 3;
    return [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
  };
  const colour = (layer: 38 | 48, [r, g, b]: readonly number[]): string =>
    depth === 'truecolor'
      ? `${ESC}[${String(layer)};2;${String(r)};${String(g)};${String(b)}m`
      : `${ESC}[${String(layer)};5;${String(rgbTo256(r ?? 0, g ?? 0, b ?? 0))}m`;

  const lines: string[] = [];
  for (let y = 0; y < info.height; y += 2) {
    let line = '';
    for (let x = 0; x < info.width; x++) {
      line += colour(38, pixel(x, y)) + colour(48, pixel(x, y + 1)) + '▀';
    }
    lines.push(line + `${ESC}[0m`);
  }
  return lines;
}

/** Deletes one image (and its placements) by id. */
export function kittyDelete(id: number): string {
  return `${ESC}_Ga=d,d=I,i=${String(id)},q=2${ESC}\\`;
}
