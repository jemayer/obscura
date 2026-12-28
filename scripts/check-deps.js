// Runs before `tsc` in the npm scripts. When a package from package.json is
// missing (typically after pulling a release without `npm install`), tsc
// would fail with dozens of "Cannot find module" errors; this says it in one
// line instead. Plain JavaScript with Node's own modules only: it must run
// before anything is compiled or installed.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { styleText } from 'node:util';

const SHOWN = 5;

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const names = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.devDependencies ?? {}),
];

/** Bold and red in a terminal, like src/terminal/output.ts. */
function printError(text) {
  console.error(styleText(['bold', 'red'], text, { stream: process.stderr }));
}

if (!existsSync('node_modules')) {
  printError('✗ Dependencies are not installed — run `npm install` first.');
  process.exit(1);
}

const missing = names.filter(
  (name) => !existsSync(join('node_modules', name, 'package.json')),
);

if (missing.length > 0) {
  const shown = missing.slice(0, SHOWN).join(', ');
  const rest = missing.length - SHOWN;
  const list = rest > 0 ? `${shown} and ${String(rest)} more` : shown;
  printError(
    `✗ Some dependencies are missing (${list}) — run \`npm install\` first.`,
  );
  process.exit(1);
}
