import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const HOOK = resolve(
  import.meta.dirname,
  '..',
  '.claude/hooks/require-docs-line.js',
);

/** Runs the hook as Claude Code does: the tool call as JSON on stdin. */
function run(command: string): { status: number | null; stderr: string } {
  return spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }),
    encoding: 'utf-8',
  });
}

describe('docs check hook', () => {
  it.each([
    'git commit -m "fix(exif): read WebP"',
    'npm test && git commit -q -m "fix: x"',
    'git add a\ngit commit -m "fix: x"',
    'git -C /some/repo commit -m "fix: x"',
    'git -c user.name=x commit -m "fix: x"',
    'GIT_EDITOR=true git commit',
    'git commit -m "fix: x\n\nDocs:"',
    'git commit -m "fix: correct the Docs: prefix"',
    'git commit --amend -m "fix: x"',
  ])('blocks a commit without a docs result: %s', (command) => {
    const result = run(command);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('CONTRIBUTING.md');
    expect(result.stderr).toContain('Docs:');
  });

  it.each([
    'git commit -m "fix: x\n\nDocs: updated cli.md; checked README: nothing"',
    'git commit -m "fix: x" -m "Docs: nothing to change, checked README"',
    'git commit --amend --no-edit',
    'git log --grep commit',
    'git commit-graph write',
    'git show HEAD && grep -rn "git commit" docs',
    'npm test',
  ])('lets through: %s', (command) => {
    expect(run(command).status).toBe(0);
  });
});
