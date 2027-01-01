import { existsSync, readdirSync } from 'node:fs';
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import * as cheerio from 'cheerio';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { build, type BuildResult } from '../../src/build.js';

const PROJECT_ROOT = resolve(import.meta.dirname, '..', '..');
const THEMES_DIR = resolve(PROJECT_ROOT, 'themes');
const FIXTURE_DIR = resolve(PROJECT_ROOT, 'test', 'fixtures', 'site');

/** Every template the build renders; a theme must provide all of them. */
export const REQUIRED_TEMPLATES: readonly string[] = [
  'homepage.html',
  'gallery-index.html',
  'gallery.html',
  'photo.html',
  'blog-index.html',
  'blog-post.html',
  'page.html',
  'tag-index.html',
  'tag.html',
  'location-index.html',
  'location.html',
  '404.html',
  'feed.xml',
  'sitemap.xml',
];

/** Names of the built-in themes: folders in themes/ with a manifest.yaml. */
export function builtinThemes(): string[] {
  return readdirSync(THEMES_DIR, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        existsSync(resolve(THEMES_DIR, entry.name, 'manifest.yaml')),
    )
    .map((entry) => entry.name)
    .sort();
}

export function themeDir(theme: string): string {
  return resolve(THEMES_DIR, theme);
}

export interface FixtureBuildOptions {
  /** Values merged into the fixture's site.yaml (after `theme`). */
  readonly siteYaml?: Readonly<Record<string, unknown>>;
  /** Runs on the work copy before the build, e.g. to add photos. */
  readonly prepare?: (workDir: string) => Promise<void>;
}

export interface FixtureBuild {
  readonly workDir: string;
  readonly distDir: string;
  readonly result: BuildResult;
}

/**
 * Copy the test fixture site to a fresh temp dir, switch it to `theme`,
 * link the real built-in theme into it, and build it.
 */
export async function buildFixtureWithTheme(
  theme: string,
  options: FixtureBuildOptions = {},
): Promise<FixtureBuild> {
  const workDir = await mkdtemp(resolve(tmpdir(), `obscura-theme-${theme}-`));
  await cp(FIXTURE_DIR, workDir, { recursive: true });

  const siteYamlPath = resolve(workDir, 'site', 'config', 'site.yaml');
  const siteYaml = parseYaml(await readFile(siteYamlPath, 'utf-8')) as Record<
    string,
    unknown
  >;
  await writeFile(
    siteYamlPath,
    stringifyYaml({ ...siteYaml, theme, ...options.siteYaml }),
  );

  // The fixture's empty themes/ dir isn't tracked by git, so create it.
  await mkdir(resolve(workDir, 'themes'), { recursive: true });
  await symlink(themeDir(theme), resolve(workDir, 'themes', theme));

  if (options.prepare) await options.prepare(workDir);

  const result = await build(workDir);
  return { workDir, distDir: resolve(workDir, 'dist'), result };
}

export async function removeWorkDir(workDir: string): Promise<void> {
  await rm(workDir, { recursive: true, force: true });
}

/** Load a built page (path relative to `dist/`) for querying. */
export async function page(
  site: FixtureBuild,
  path: string,
): Promise<cheerio.CheerioAPI> {
  return cheerio.load(await readFile(resolve(site.distDir, path), 'utf-8'));
}

/** The theme's built stylesheet, `assets/theme/css/style.css`, without comments. */
export async function themeCss(site: FixtureBuild): Promise<string> {
  return (
    await readFile(
      resolve(site.distDir, 'assets', 'theme', 'css', 'style.css'),
      'utf-8',
    )
  ).replace(/\/\*[\s\S]*?\*\//gu, '');
}

/**
 * Every top-level block opened by `head` (e.g. `@media (max-width: 47.999em) {`),
 * joined. A block ends at the first closing brace at the start of a line.
 */
export function mediaBlocks(css: string, head: string): string {
  const parts: string[] = [];
  let start = css.indexOf(head);
  while (start >= 0) {
    const end = css.indexOf('\n}', start);
    parts.push(css.slice(start, end));
    start = css.indexOf(head, end);
  }
  return parts.join('\n');
}

/** The CSS with every top-level block opened by `head` cut out. */
export function outsideMedia(css: string, head: string): string {
  let out = css;
  let start = out.indexOf(head);
  while (start >= 0) {
    const end = out.indexOf('\n}', start);
    out = out.slice(0, start) + out.slice(end + 2);
    start = out.indexOf(head);
  }
  return out;
}

/** sRGB relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const channel = (i: number): number => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

/** The #rrggbb colour of an rgba() colour lying on a #rrggbb one. */
export function blend(rgba: string, below: string): string {
  const [r = 0, g = 0, b = 0, alpha = 1] = (rgba.match(/[\d.]+/gu) ?? []).map(
    Number,
  );
  return [r, g, b].reduce((hex, channel, i) => {
    const under = parseInt(below.slice(1 + 2 * i, 3 + 2 * i), 16);
    const mixed = Math.round(channel * alpha + under * (1 - alpha));
    return hex + mixed.toString(16).padStart(2, '0');
  }, '#');
}
