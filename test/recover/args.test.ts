import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseRecoverArgs, targetIsEmpty } from '../../src/recover/args.js';
import { renderMessage } from '../../src/messages.js';
import { failureMessage } from '../../src/reporters/plain.js';

// Recovery never overwrites an existing site (obscura-49bp)

const URL = 'https://site.example';

const refusal = (...argv: string[]): string => {
  try {
    parseRecoverArgs(argv);
  } catch (error) {
    return renderMessage(failureMessage(error, 'Recovery failed'));
  }
  return 'accepted';
};

describe('parseRecoverArgs', () => {
  it('takes the address and a target folder', () => {
    expect(parseRecoverArgs([URL, 'recovered'])).toEqual({
      url: URL,
      targetDir: resolve('recovered'),
    });
  });

  it('recovers into the current folder by default', () => {
    expect(parseRecoverArgs([URL]).targetDir).toBe(process.cwd());
  });

  it.each([
    [[URL, '--force']],
    [['--force', URL]],
    [[URL, 'recovered', '--force']],
  ])('refuses --force, which was removed: %j', (argv) => {
    expect(refusal(...argv)).toBe(
      '✗ Recovery failed: --force no longer exists: recovery never overwrites an existing site.\n' +
        '  Move site/ away, or recover into another folder: npm run recover -- <url> <folder>',
    );
  });

  it('never takes an unknown option for the target folder', () => {
    expect(refusal(URL, '--dry-run')).toBe(
      '✗ Recovery failed: Unknown option --dry-run\n' +
        '  Usage: npm run recover -- <url> [target-dir]',
    );
  });

  it('shows the usage without an address', () => {
    expect(refusal()).toBe(
      '✗ Recovery failed: The address of the site is missing.\n' +
        '  Usage: npm run recover -- <url> [target-dir]',
    );
  });
});

describe('targetIsEmpty', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'obscura-recover-args-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('accepts a folder without site/, or with an empty one', async () => {
    expect(await targetIsEmpty(dir)).toBe(true);
    expect(await targetIsEmpty(join(dir, 'missing'))).toBe(true);
    await mkdir(join(dir, 'site'));
    expect(await targetIsEmpty(dir)).toBe(true);
  });

  it('refuses a site/ with anything in it', async () => {
    await mkdir(join(dir, 'site'));
    await writeFile(join(dir, 'site', 'notes.txt'), '');
    expect(await targetIsEmpty(dir)).toBe(false);
  });
});
