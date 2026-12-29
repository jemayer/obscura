import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { obscuraVersion } from '../src/obscura-version.js';

let work: string;
let repo: string;

function git(cwd: string, ...args: readonly string[]): string {
  return execFileSync(
    'git',
    [
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      '-c',
      'commit.gpgsign=false',
      '-c',
      'tag.gpgsign=false',
      ...args,
    ],
    { cwd, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim();
}

/** Write a file, commit it, and return the commit's short hash. */
function commit(cwd: string, file: string, text: string): string {
  mkdirSync(dirname(join(cwd, file)), { recursive: true });
  writeFileSync(join(cwd, file), text);
  git(cwd, 'add', '--all');
  git(cwd, 'commit', '-m', `change ${file}`);
  return git(cwd, 'rev-parse', '--short', 'HEAD');
}

describe('obscuraVersion', () => {
  beforeEach(() => {
    // A git hook running the tests would point git at the outer repository
    for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) {
      vi.stubEnv(name, undefined);
    }
    work = mkdtempSync(join(tmpdir(), 'obscura-version-'));
    repo = join(work, 'obscura');
    mkdirSync(repo);
    git(repo, 'init', '-b', 'main');
    commit(repo, 'package.json', '{"version":"1.2.3"}');
    git(repo, 'tag', 'v1.2.3');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(work, { recursive: true, force: true });
  });

  const plain = { version: '1.2.3', full: '1.2.3' };

  it('is the plain version on a release', () => {
    expect(obscuraVersion(repo)).toEqual(plain);
  });

  it('adds the engine commits since the release and the newest hash', () => {
    commit(repo, 'src/a.ts', '1');
    const newest = commit(repo, 'themes/x/base.html', '2');
    commit(repo, 'docs/a.md', '3');
    expect(obscuraVersion(repo)).toEqual({
      version: '1.2.3',
      full: `1.2.3+2 (${newest})`,
    });
  });

  it('ignores commits to site/', () => {
    commit(repo, 'site/config/site.yaml', 'title: Mine');
    expect(obscuraVersion(repo)).toEqual(plain);
  });

  it("shows Obscura's own commit in a fork that merged it", () => {
    git(repo, 'switch', '-c', 'fork');
    commit(repo, 'site/a.md', 'mine');
    git(repo, 'switch', 'main');
    const upstream = commit(repo, 'src/a.ts', '1');
    git(repo, 'switch', 'fork');
    git(repo, 'merge', '--no-ff', '-m', 'merge upstream', 'main');
    commit(repo, 'site/b.md', 'mine too');
    expect(obscuraVersion(repo).full).toBe(`1.2.3+1 (${upstream})`);
  });

  it('is the plain version without the tag', () => {
    commit(repo, 'src/a.ts', '1');
    git(repo, 'tag', '-d', 'v1.2.3');
    expect(obscuraVersion(repo)).toEqual(plain);
  });

  it('is the plain version when the tag is not in the history', () => {
    git(repo, 'switch', '--orphan', 'rewritten');
    // Not the same text: an identical commit would get the tagged one's hash
    commit(repo, 'package.json', '{ "version": "1.2.3" }');
    commit(repo, 'src/a.ts', '1');
    expect(obscuraVersion(repo)).toEqual(plain);
  });

  it('is the plain version in a shallow clone, even with the tag', () => {
    commit(repo, 'src/a.ts', '1');
    commit(repo, 'src/a.ts', '2');
    const clone = join(work, 'clone');
    const url = pathToFileURL(repo).href;
    git(work, 'clone', '--depth', '1', url, clone);
    git(clone, 'fetch', '--depth', '1', 'origin', 'tag', 'v1.2.3');
    expect(obscuraVersion(clone)).toEqual(plain);
  });

  it('is the plain version without git', () => {
    commit(repo, 'src/a.ts', '1');
    rmSync(join(repo, '.git'), { recursive: true, force: true });
    expect(obscuraVersion(repo)).toEqual(plain);
  });

  it('is the plain version when git is not installed', () => {
    commit(repo, 'src/a.ts', '1');
    vi.stubEnv('PATH', work);
    expect(obscuraVersion(repo)).toEqual(plain);
  });

  it('ignores a repository around the Obscura folder', () => {
    const inner = join(repo, 'tools', 'obscura');
    mkdirSync(inner, { recursive: true });
    cpSync(join(repo, 'package.json'), join(inner, 'package.json'));
    commit(repo, 'tools/obscura/src/a.ts', '1');
    expect(obscuraVersion(inner)).toEqual(plain);
  });

  it('ignores a GIT_DIR that points to another repository', () => {
    const newest = commit(repo, 'src/a.ts', '1');
    const other = join(work, 'other');
    mkdirSync(other);
    git(other, 'init');
    vi.stubEnv('GIT_DIR', join(other, '.git'));
    expect(obscuraVersion(repo).full).toBe(`1.2.3+1 (${newest})`);
  });
});
