import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { resolve, join } from 'node:path';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { copyThemeAssets, loadTheme } from '../src/theme.js';

const BUILTIN_THEMES = resolve(import.meta.dirname, '..', 'themes');

const MANIFEST = 'name: Test\ndescription: A test theme\nversion: 1.0.0\n';

describe('loadTheme', () => {
  let root: string;
  let userThemes: string;
  let builtinThemes: string;

  async function makeTheme(
    themesDir: string,
    name: string,
    manifest: string | null = MANIFEST,
  ): Promise<string> {
    const dir = resolve(themesDir, name);
    await mkdir(dir, { recursive: true });
    if (manifest !== null) {
      await writeFile(resolve(dir, 'manifest.yaml'), manifest);
    }
    return dir;
  }

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'obscura-theme-'));
    userThemes = resolve(root, 'site', 'themes');
    builtinThemes = resolve(root, 'themes');
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('loads the real built-in editorial theme', async () => {
    const theme = await loadTheme([BUILTIN_THEMES], 'editorial');
    expect(theme.manifest.name).toBeTruthy();
    expect(theme.dir).toBe(resolve(BUILTIN_THEMES, 'editorial'));
    expect(theme.templatesDir).toBe(
      resolve(BUILTIN_THEMES, 'editorial', 'templates'),
    );
    expect(existsSync(resolve(theme.templatesDir, 'base.html'))).toBe(true);
  });

  it('prefers a user theme over a built-in theme of the same name', async () => {
    const userDir = await makeTheme(
      userThemes,
      'editorial',
      'name: Mine\ndescription: Customised\nversion: 9.9.9\n',
    );
    await makeTheme(builtinThemes, 'editorial');

    const theme = await loadTheme([userThemes, builtinThemes], 'editorial');

    expect(theme.dir).toBe(userDir);
    expect(theme.manifest).toEqual({
      name: 'Mine',
      description: 'Customised',
      version: '9.9.9',
    });
  });

  it('falls back to the built-in theme when there is no user theme', async () => {
    const builtinDir = await makeTheme(builtinThemes, 'editorial');
    const theme = await loadTheme([userThemes, builtinThemes], 'editorial');
    expect(theme.dir).toBe(builtinDir);
    expect(theme.assetsDir).toBe(resolve(builtinDir, 'assets'));
  });

  it('fails with every searched path and a config hint when the theme is missing', async () => {
    const error: unknown = await loadTheme(
      [userThemes, builtinThemes],
      'nope',
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    const message = (error as Error).message;
    expect(message).toContain('Theme "nope" not found');
    expect(message).toContain(resolve(userThemes, 'nope'));
    expect(message).toContain(resolve(builtinThemes, 'nope'));
    expect(message).toContain('site/config/site.yaml');
  });

  it('fails when the theme has no manifest.yaml', async () => {
    await makeTheme(builtinThemes, 'bare', null);
    await expect(loadTheme([builtinThemes], 'bare')).rejects.toThrow(
      'Every theme must have a manifest.yaml',
    );
  });

  it('fails when the manifest lacks a required field', async () => {
    await makeTheme(
      builtinThemes,
      'broken',
      'name: Broken\ndescription: No version\n',
    );
    await expect(loadTheme([builtinThemes], 'broken')).rejects.toThrow(
      'Invalid theme manifest',
    );
  });
});

describe('copyThemeAssets', () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'obscura-theme-assets-'));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('copies the theme assets to dist/assets/theme/', async () => {
    const assetsDir = resolve(root, 'theme', 'assets');
    await mkdir(resolve(assetsDir, 'css'), { recursive: true });
    await writeFile(resolve(assetsDir, 'css', 'style.css'), 'body {}');
    const distDir = resolve(root, 'dist');

    await copyThemeAssets(
      {
        manifest: { name: 'T', description: 'T', version: '1' },
        dir: resolve(root, 'theme'),
        templatesDir: resolve(root, 'theme', 'templates'),
        assetsDir,
      },
      distDir,
    );

    expect(
      await readFile(
        resolve(distDir, 'assets', 'theme', 'css', 'style.css'),
        'utf-8',
      ),
    ).toBe('body {}');
  });

  it('does nothing for a theme without an assets folder', async () => {
    const distDir = resolve(root, 'dist');
    await copyThemeAssets(
      {
        manifest: { name: 'T', description: 'T', version: '1' },
        dir: resolve(root, 'theme'),
        templatesDir: resolve(root, 'theme', 'templates'),
        assetsDir: resolve(root, 'theme', 'assets'),
      },
      distDir,
    );
    expect(existsSync(resolve(distDir, 'assets', 'theme'))).toBe(false);
  });
});
