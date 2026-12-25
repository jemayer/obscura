import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

// The check runs before `tsc` in the npm scripts, so a missing package gives
// one clear line instead of dozens of compile errors (issue #52,
// obscura-tnp8). It runs as npm runs it: a separate process in the project.

const SCRIPT = resolve(import.meta.dirname, '..', 'scripts', 'check-deps.js');

let project: string;

async function install(...names: readonly string[]): Promise<void> {
  for (const name of names) {
    const dir = join(project, 'node_modules', name);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'package.json'), `{"name":"${name}"}`);
  }
}

function check(): { status: number | null; stdout: string; stderr: string } {
  const run = spawnSync(process.execPath, [SCRIPT], {
    cwd: project,
    encoding: 'utf8',
  });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

beforeEach(async () => {
  project = await mkdtemp(join(tmpdir(), 'obscura-check-deps-'));
  await writeFile(
    join(project, 'package.json'),
    JSON.stringify({
      dependencies: { ink: '^7', react: '^19', '@inkjs/ui': '^2' },
      devDependencies: { typescript: '^5' },
    }),
  );
});

afterEach(async () => {
  await rm(project, { recursive: true, force: true });
});

describe('check-deps', () => {
  it('is silent and succeeds when every package is installed', async () => {
    await install('ink', 'react', '@inkjs/ui', 'typescript');
    expect(check()).toEqual({ status: 0, stdout: '', stderr: '' });
  });

  it('names the missing packages and fails', async () => {
    await install('@inkjs/ui', 'typescript');
    const { status, stdout, stderr } = check();
    expect(status).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toBe(
      '✗ Some dependencies are missing (ink, react) — run `npm install` first.\n',
    );
  });

  it('counts dev dependencies too: the build needs tsc', async () => {
    await install('ink', 'react', '@inkjs/ui');
    expect(check().stderr).toContain('(typescript)');
  });

  it('says so in one line when nothing is installed yet', () => {
    const { status, stderr } = check();
    expect(status).toBe(1);
    expect(stderr).toBe(
      '✗ Dependencies are not installed — run `npm install` first.\n',
    );
  });

  it('names five at most, and counts the rest', async () => {
    await writeFile(
      join(project, 'package.json'),
      JSON.stringify({
        dependencies: Object.fromEntries(
          ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'kept'].map((n) => [n, '1']),
        ),
      }),
    );
    await install('kept');
    expect(check().stderr).toBe(
      '✗ Some dependencies are missing (a, b, c, d, e and 2 more) — run `npm install` first.\n',
    );
  });
});

describe('the npm scripts', () => {
  it('check the dependencies before every compile', async () => {
    const pkg = JSON.parse(
      await readFile(
        resolve(import.meta.dirname, '..', 'package.json'),
        'utf8',
      ),
    ) as { scripts: Record<string, string> };
    const compiling = Object.entries(pkg.scripts).filter(([, command]) =>
      /\btsc\b/u.test(command),
    );
    expect(compiling.length).toBeGreaterThan(5);
    for (const [name, command] of compiling) {
      expect(`${name}: ${command}`).toMatch(
        new RegExp(`^${name}: node scripts/check-deps\\.js && tsc`, 'u'),
      );
    }
  });
});
