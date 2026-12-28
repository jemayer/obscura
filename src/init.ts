import { resolve } from 'node:path';
import { initSite } from './init-site.js';

/** npm run init: copy the example site into site/. */
async function main(): Promise<void> {
  if (!(await initSite(resolve(process.cwd())))) process.exitCode = 1;
}

void main();
