import { describe, expect, it } from 'vitest';
import { cameraName, tidyCamera, tidyLens } from '../src/camera-names.js';

describe('cameraName (from EXIF make and model)', () => {
  it.each([
    ['LEICA CAMERA AG', 'LEICA Q2', 'LEICA Q2'],
    ['LEICA CAMERA AG', 'LEICA Q3 43', 'LEICA Q3 43'],
    ['RICOH IMAGING COMPANY, LTD.', 'RICOH GR III', 'RICOH GR III'],
    [
      'RICOH IMAGING COMPANY, LTD.',
      'PENTAX K-3 Mark III',
      'PENTAX K-3 Mark III',
    ],
    ['NIKON CORPORATION', 'NIKON Z 6', 'NIKON Z 6'],
    ['OLYMPUS IMAGING CORP.', 'E-M5', 'OLYMPUS E-M5'],
    ['OLYMPUS CORPORATION', 'E-M1MarkII', 'OLYMPUS E-M1MarkII'],
    ['OM Digital Solutions', 'OM-1', 'OM-1'],
    ['PENTAX Corporation', 'PENTAX K-5', 'PENTAX K-5'],
    // obscura-6q3q
    ['PENTAX RICOH IMAGING', 'PENTAX K-3', 'PENTAX K-3'],
    ['OLYMPUS OPTICAL CO.,LTD', 'C-2020Z', 'OLYMPUS C-2020Z'],
    ['CASIO COMPUTER CO.,LTD.', 'EX-Z1000', 'CASIO EX-Z1000'],
    ['CASIO COMPUTER CO.,LTD', 'EX-Z750', 'CASIO EX-Z750'],
    ['EASTMAN KODAK COMPANY', 'KODAK DC210', 'KODAK DC210'],
    ['Minolta Co., Ltd.', 'DiMAGE 7', 'Minolta DiMAGE 7'],
  ])('%s + %s → %s', (make, model, expected) => {
    expect(cameraName(make, model)).toBe(expected);
  });

  it('keeps names that are already fine', () => {
    expect(cameraName('NIKON', 'NIKON D850')).toBe('NIKON D850');
    expect(cameraName('FUJIFILM', 'X-T4')).toBe('FUJIFILM X-T4');
    expect(cameraName('Canon', 'Canon EOS 5D')).toBe('Canon EOS 5D');
    expect(cameraName('Apple', 'iPhone 16 Pro Max')).toBe(
      'Apple iPhone 16 Pro Max',
    );
    expect(cameraName('SONY', 'ILCE-7M3')).toBe('SONY ILCE-7M3');
    expect(cameraName(undefined, 'X100V')).toBe('X100V');
    expect(cameraName('FUJIFILM', undefined)).toBeUndefined();
  });
});

describe('tidyCamera (names already stored in sidecars)', () => {
  it.each([
    ['LEICA CAMERA AG LEICA Q2', 'LEICA Q2'],
    ['RICOH IMAGING COMPANY, LTD. RICOH GR III', 'RICOH GR III'],
    ['RICOH IMAGING COMPANY, LTD. PENTAX K-3 Mark III', 'PENTAX K-3 Mark III'],
    ['NIKON CORPORATION NIKON Z 6', 'NIKON Z 6'],
    ['OLYMPUS IMAGING CORP. E-M5', 'OLYMPUS E-M5'],
    ['OLYMPUS CORPORATION E-M1MarkII', 'OLYMPUS E-M1MarkII'],
    ['OM Digital Solutions OM-1', 'OM-1'],
    ['PENTAX Corporation PENTAX K-5', 'PENTAX K-5'],
    ['PENTAX RICOH IMAGING PENTAX K-3', 'PENTAX K-3'],
    ['OLYMPUS OPTICAL CO.,LTD C-2020Z', 'OLYMPUS C-2020Z'],
    ['CASIO COMPUTER CO.,LTD. EX-Z1000', 'CASIO EX-Z1000'],
    ['EASTMAN KODAK COMPANY KODAK DC210', 'KODAK DC210'],
  ])('%s → %s', (stored, expected) => {
    expect(tidyCamera(stored)).toBe(expected);
  });

  it('leaves everything else as written', () => {
    for (const name of [
      'LEICA Q2',
      'Leica M6',
      'FUJIFILM X-T4',
      'EPSON Perfection V800/V850',
      'Screenshot',
      'Apple iPhone 16 Pro Max',
      // "Company" is only cut off after Kodak
      'Camera Company No. 4',
    ]) {
      expect(tidyCamera(name)).toBe(name);
    }
  });
});

describe('tidyLens', () => {
  it('drops a trailing .0 from focal lengths', () => {
    expect(tidyLens('58.0 mm')).toBe('58 mm');
    expect(tidyLens('17.0-70.0 mm')).toBe('17-70 mm');
  });

  it('leaves everything else as written', () => {
    for (const lens of [
      'SUMMILUX 1:1.7/28 ASPH.',
      'XF100-400mmF4.5-5.6 R LM OIS WR',
      'GR LENS 18.3mm F2.8',
      'iPhone 16 Pro Max back triple camera 6.765mm f/1.78',
      'Canon FD 50mm 1:1.8',
      'EF50mm f/1.0L USM',
    ]) {
      expect(tidyLens(lens)).toBe(lens);
    }
  });
});
