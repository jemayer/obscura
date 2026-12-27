import { resolve } from 'node:path';
import { validateContent } from './validate-content.js';

/** npm run validate: check the content without building the site. */
async function main(): Promise<void> {
  if (!(await validateContent(resolve(process.cwd())))) process.exitCode = 1;
}

void main();
