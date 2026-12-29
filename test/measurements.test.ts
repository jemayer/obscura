import { describe, expect, it } from 'vitest';
import {
  readMeasurement,
  roundMeasurement,
  type NumberField,
} from '../src/measurements.js';

describe('roundMeasurement', () => {
  it('rounds to two decimals', () => {
    expect(roundMeasurement(8.23423451)).toBe(8.23);
    expect(roundMeasurement(50)).toBe(50);
  });
});

describe('readMeasurement', () => {
  it.each<[NumberField, string | number, number | undefined]>([
    ['focal_length', 50, 50],
    ['focal_length', '50', 50],
    ['focal_length', '50mm', 50],
    ['focal_length', '50 MM', 50],
    ['focal_length', 8.23423451, 8.23],
    ['focal_length', '8.23423451mm', 8.23],
    ['aperture', 'f/2.8', 2.8],
    ['aperture', 'F2.8', 2.8],
    ['aperture', 'f / 2.8', 2.8],
    ['aperture', 1.7999, 1.8],
    ['aperture', 0.95, 0.95],
    ['aperture', 'f/0.95', 0.95],
    ['aperture', 'f/.95', 0.95],
    ['aperture', '.95', 0.95],
    ['aperture', '2,8', 2.8],
    ['aperture', 'f/2,8', 2.8],
    ['aperture', 'ƒ/2.8', 2.8],
    ['focal_length', '18,5 mm', 18.5],
    // Thousands or decimals? Not for us to guess
    ['focal_length', '1,200mm', undefined],
    ['iso', '1,250', undefined],
    ['gps_lat', '52,52', undefined],
    ['iso', 'ISO 200', 200],
    ['iso', 'iso200', 200],
    ['iso', '200', 200],
    ['gps_lat', 52.520008123, 52.520008123],
    ['gps_lon', '-13.4', -13.4],
    ['focal_length', 'wide', undefined],
    ['focal_length', '24-70mm', undefined],
    ['focal_length', 'f/2.8', undefined],
    ['aperture', '50mm', undefined],
    ['gps_lat', '52mm', undefined],
    ['iso', '', undefined],
    ['iso', Infinity, undefined],
  ])('%s: %j is %j', (field, input, expected) => {
    expect(readMeasurement(field, input)).toBe(expected);
  });
});
