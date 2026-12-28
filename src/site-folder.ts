import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

/**
 * Whether there is nothing in a project's site/ yet. `init` and `recover`
 * only write into an empty one, so they never mix with or overwrite a site.
 */
export async function siteIsEmpty(projectDir: string): Promise<boolean> {
  const siteDir = resolve(projectDir, 'site');
  if (!existsSync(siteDir)) return true;
  return (await readdir(siteDir)).length === 0;
}
