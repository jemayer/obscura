import { existsSync } from 'node:fs';
import { cp, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { MessageLayout } from './messages.js';
import { printLines, type TextOutput } from './reporters/plain.js';
import { siteIsEmpty } from './site-folder.js';
import { terminalOutput } from './terminal/output.js';

/**
 * Copies the example site into site/. Returns whether it did: false when
 * something is in the way, after saying what to do.
 */
export async function initSite(
  projectDir: string,
  out: TextOutput = terminalOutput,
): Promise<boolean> {
  const exampleDir = resolve(projectDir, 'examples', 'default-site', 'site');
  const siteTarget = resolve(projectDir, 'site');

  if (!(await siteIsEmpty(projectDir))) {
    printLines(
      out,
      new MessageLayout(true).lines({
        kind: 'error',
        text: 'site/ already has something in it, so nothing was copied.',
        details: [
          'To start with the example site, move site/ away first. To keep your files, add what is missing yourself, e.g. site/config/site.yaml.',
        ],
      }),
    );
    return false;
  }

  if (!existsSync(exampleDir)) {
    out.error(
      'Error: examples/default-site/site/ not found. Are you in the Obscura project root?',
    );
    return false;
  }

  out.log('Copying example site into site/...');

  await cp(exampleDir, siteTarget, { recursive: true });
  await mkdir(resolve(siteTarget, 'themes'), { recursive: true });

  out.log('');
  out.log('Done! Your site is ready.');
  out.log('Everything under site/ is yours — edit freely.');
  out.log('');
  out.log('Next steps:');
  out.log('');
  out.log('  1. npm run build     — build the site with example content');
  out.log('  2. npm run dev       — preview at http://localhost:3000');
  out.log('  3. Edit site/config/site.yaml to set your site title and URL');
  out.log('  4. Replace the sample galleries with your own photos');
  out.log(
    '  5. Replace the texts in site/content/pages/ (index.md is the homepage)',
  );
  out.log('');
  return true;
}
