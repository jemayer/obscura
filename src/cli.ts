import { resolve } from 'node:path';
import { build } from './build.js';
import { createPlainReporter } from './reporters/plain.js';
import { createLiveReporter } from './tui/build-progress.js';

async function main(): Promise<void> {
  const projectDir = resolve(process.cwd());
  const clean = process.argv.includes('--clean');
  // Live progress on a terminal; the plain lines everywhere else (CI, pipes).
  const reporter =
    process.stdout.isTTY && process.env['CI'] === undefined
      ? createLiveReporter(projectDir)
      : createPlainReporter();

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
