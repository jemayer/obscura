import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ErrorWithDetails } from '../messages.js';

export interface RecoverArgs {
  readonly url: string;
  readonly targetDir: string;
}

const USAGE = 'Usage: npm run recover -- <url> [target-dir]';

/** What to do instead of overwriting a site. */
export const OTHER_FOLDER =
  'or recover into another folder: npm run recover -- <url> <folder>';

export function parseRecoverArgs(argv: readonly string[]): RecoverArgs {
  // Existed up to 0.5.0. Refused by name, because it is in people's notes
  if (argv.includes('--force')) {
    throw new ErrorWithDetails(
      '--force no longer exists: recovery never overwrites an existing site.',
      [`Move site/ away, ${OTHER_FOLDER}`],
    );
  }
  // Otherwise an option would become the name of the target folder
  const option = argv.find((arg) => arg.startsWith('-'));
  if (option !== undefined) {
    throw new ErrorWithDetails(`Unknown option ${option}`, [USAGE]);
  }
  const [url, targetDir] = argv;
  if (url === undefined) {
    throw new ErrorWithDetails('The address of the site is missing.', [USAGE]);
  }
  return { url, targetDir: resolve(targetDir ?? process.cwd()) };
}

/** Whether there is no site in the folder yet that recovery would mix with. */
export async function targetIsEmpty(targetDir: string): Promise<boolean> {
  const sitePath = resolve(targetDir, 'site');
  if (!existsSync(sitePath)) return true;
  return (await readdir(sitePath)).length === 0;
}
