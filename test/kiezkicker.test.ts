/**
 * Kiezkicker-specific behaviour: the parts of the theme that are logic, not
 * looks. The theme contract every theme must meet lives in
 * theme-contract.test.ts.
 */
import { describe, it, expect } from 'vitest';
import { resolve } from 'node:path';
import { loadTheme } from '../src/theme.js';

const THEMES_DIR = resolve(import.meta.dirname, '..', 'themes');

describe('kiezkicker theme', () => {
  it('loads as a built-in theme', async () => {
    const theme = await loadTheme([THEMES_DIR], 'kiezkicker');
    expect(theme.manifest.name).toBe('kiezkicker');
  });
});
