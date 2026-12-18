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
