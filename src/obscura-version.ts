import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** What a change to Obscura itself touches, unlike the user's own `site/`. */
const ENGINE_PATHS = ['src', 'themes', 'package.json', 'package-lock.json'];

export interface ObscuraVersion {
  /** The version in package.json: "0.6.1" */
  readonly version: string;
  /**
   * The version with the patch level when the checkout is past that release:
   * "0.6.1+3 (13a0d60)"
   */
  readonly full: string;
}

/** The version of the Obscura in `root`, its project folder. */
export function obscuraVersion(root: string): ObscuraVersion {
  const pkg = JSON.parse(
    readFileSync(resolve(root, 'package.json'), 'utf-8'),
  ) as { version: string };
  return {
    version: pkg.version,
    full: pkg.version + patchLevel(root, `v${pkg.version}`),
  };
}

/**
 * The engine commits since the release tag, as "+3 (13a0d60)". Empty on the
 * release, and when git can't tell: no git, no tag, or an incomplete history.
 * That needs no message, because the version alone is still right.
 */
function patchLevel(root: string, tag: string): string {
  // Set inside git hooks; they would point git at another repository
  const env = { ...process.env };
  delete env['GIT_DIR'];
  delete env['GIT_WORK_TREE'];
  delete env['GIT_INDEX_FILE'];

  const git = (...args: readonly string[]): string =>
    execFileSync('git', args, {
      cwd: root,
      env,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();

  try {
    // Not empty: Obscura lies in a subfolder of somebody else's repository
    if (git('rev-parse', '--show-prefix') !== '') return '';
    if (git('rev-parse', '--is-shallow-repository') !== 'false') return '';
    // Fails when the tag is missing or not in this history
    git('merge-base', '--is-ancestor', `refs/tags/${tag}`, 'HEAD');

    const range = [`refs/tags/${tag}..HEAD`, '--', ...ENGINE_PATHS];
    const count = git('rev-list', '--count', ...range);
    if (count === '0') return '';
    const newest = git('rev-list', '-1', '--abbrev-commit', ...range);
    return `+${count} (${newest})`;
  } catch {
    return '';
  }
}
