/**
 * Kiezkicker-specific behaviour: the parts of the theme that are logic, not
 * looks. The theme contract every theme must meet lives in
 * theme-contract.test.ts.
 */
import { describe, it, expect, afterAll } from 'vitest';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as cheerio from 'cheerio';
import { loadTheme } from '../src/theme.js';
import {
  buildFixtureWithTheme,
  removeWorkDir,
  type FixtureBuild,
  type FixtureBuildOptions,
} from './helpers/themes.js';

const THEMES_DIR = resolve(import.meta.dirname, '..', 'themes');

const workDirs: string[] = [];

async function buildKk(
  options: FixtureBuildOptions = {},
): Promise<FixtureBuild> {
  const site = await buildFixtureWithTheme('kiezkicker', options);
  workDirs.push(site.workDir);
  return site;
}

async function page(
  site: FixtureBuild,
  path: string,
): Promise<cheerio.CheerioAPI> {
  return cheerio.load(await readFile(resolve(site.distDir, path), 'utf-8'));
}

afterAll(async () => {
  await Promise.all(workDirs.map((d) => removeWorkDir(d)));
});

describe('kiezkicker theme', () => {
  it('loads as a built-in theme', async () => {
    const theme = await loadTheme([THEMES_DIR], 'kiezkicker');
    expect(theme.manifest.name).toBe('kiezkicker');
  });

  describe('site frame', () => {
    it('renders the ransom-note title with the exact site title', async () => {
      const site = await buildKk({ siteYaml: { title: 'Öl & Kiez Fotos' } });
      const $ = await page(site, 'index.html');
      const link = $('header .site-title a').first();
      expect(link.find('span.kk-ransom__l').length).toBeGreaterThan(0);
      // Words stay together, so a title never breaks mid-word.
      expect(
        link
          .find('span.kk-ransom__w')
          .map((_, el) => $(el).text())
          .get(),
      ).toEqual(['Öl', '&', 'Kiez', 'Fotos']);
      const clone = link.clone();
      clone.find('.site-title__separator, .site-title__subtitle').remove();
      expect(clone.text().trim()).toBe('Öl & Kiez Fotos');
    }, 60_000);

    it('ships its fonts and loads no external fonts', async () => {
      const site = await buildKk();
      const fontsDir = resolve(site.distDir, 'assets', 'theme', 'fonts');
      const files = await readdir(fontsDir);
      expect(files.filter((f) => f.endsWith('.woff2')).sort()).toEqual([
        'anton-regular.woff2',
        'courier-prime-bold.woff2',
        'courier-prime-regular.woff2',
        'special-elite-regular.woff2',
      ]);
      expect(files).toContain('StardosStencil-Bold.ttf');
      const css = await readFile(
        resolve(site.distDir, 'assets', 'theme', 'css', 'fonts.css'),
        'utf-8',
      );
      const faces = css.match(/@font-face\s*\{[^}]*\}/gu) ?? [];
      expect(faces.length).toBe(5);
      for (const face of faces) {
        expect(face).toContain('font-display: swap');
        expect(face).toMatch(/url\(['"]?\.\.\/fonts\//u);
      }
    }, 60_000);

    it('uses a ball as the theme toggle, labelled Flutlicht', async () => {
      const site = await buildKk();
      const $ = await page(site, 'index.html');
      const toggle = $('.theme-toggle').first();
      expect(toggle.length).toBe(1);
      expect(toggle.attr('aria-label') ?? '').toContain('Flutlicht');
      expect(toggle.text()).toContain('⚽');
    }, 60_000);
  });
});
