import { resolve } from 'node:path';
import { build } from './build.js';
import { createPlainReporter } from './reporters/plain.js';
import { showsLiveProgress } from './terminal/capabilities.js';
import { terminalOutput } from './terminal/output.js';
import { createLiveReporter } from './tui/build-progress.js';

async function main(): Promise<void> {
  const projectDir = resolve(process.cwd());
  const clean = process.argv.includes('--clean');
  const withWarnings = process.argv.includes('--with-warnings');
  const reporter = showsLiveProgress({
    isTTY: process.stdout.isTTY,
    columns: process.stdout.columns,
    rows: process.stdout.rows,
    env: process.env,
  })
    ? createLiveReporter(projectDir, { withWarnings })
    : createPlainReporter(terminalOutput, { withWarnings, projectDir });

  reporter.start(clean);
  try {
    const result = await build(projectDir, {
      clean,
      onEvent: reporter.onEvent,
    });
    await reporter.finish(result);
  } catch (error: unknown) {
    await reporter.fail(error);
    process.exitCode = 1;
  }
}

void main();
