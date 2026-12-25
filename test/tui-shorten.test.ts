import { describe, expect, it } from 'vitest';
import { shortenMiddle } from '../src/tui/shorten.js';

describe('shortenMiddle', () => {
  it('leaves text that fits alone', () => {
    expect(shortenMiddle('IMG_9343.jpg', 26)).toBe('IMG_9343.jpg');
    expect(shortenMiddle('abcdef', 6)).toBe('abcdef');
  });

  it('cuts in the middle, so the number and extension at the end stay', () => {
    const short = shortenMiddle('coma-photography-poly-00006.jpg', 26);
    expect(Array.from(short)).toHaveLength(26);
    expect(short).toMatch(/^coma-photog…/u);
    expect(short).toMatch(/poly-00006\.jpg$/u);
  });

  it('counts characters, not UTF-16 units', () => {
    const short = shortenMiddle('Köln-Dom-Ostansicht-bei-Nacht-2024.jpg', 20);
    expect(Array.from(short)).toHaveLength(20);
    expect(short).toMatch(/^Köln/u);
    expect(short).toMatch(/-2024\.jpg$/u);
  });

  it('copes with tiny widths', () => {
    expect(shortenMiddle('abcdef', 1)).toBe('…');
    expect(shortenMiddle('abcdef', 0)).toBe('');
  });
});
