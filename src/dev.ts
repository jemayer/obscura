import { resolve } from 'node:path';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import chokidar from 'chokidar';
import { build } from './build.js';
import { loadSiteConfig } from './config.js';
import {
  claimPort,
  portInUseMessage,
  resolveDevRequest,
} from './dev-server.js';
import { createPlainReporter } from './reporters/plain.js';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

async function main(): Promise<void> {
  const projectDir = resolve(process.cwd());
  const distDir = resolve(projectDir, 'dist');
  const port = 3000;
  const clean = process.argv.includes('--clean');
  const { onEvent } = createPlainReporter();

  // Load config to get base_path for URL stripping. A config error ends dev
  // with the same one-line message as a failed build, not a stack trace.
  let basePath: string;
  try {
    basePath = (await loadSiteConfig(projectDir)).base_path;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown error';
    console.error(`✗ Build failed: ${msg}`);
    process.exitCode = 1;
    return;
  }

  // Static file server. The port is claimed before the initial build: a
  // second `npm run dev` started by accident would otherwise build into the
  // same dist/ and .cache/ as the running one, then crash.
  const server = createServer((req, res) => {
    void (async () => {
      const found = await resolveDevRequest(req.url ?? '/', basePath, distDir);
      if (found.status === 400) {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        res.end('Bad request');
        return;
      }
      try {
        if (found.status !== 200) throw new Error('Not found');
        const filePath = found.filePath;
        const content = await readFile(filePath);
        const ext = extname(filePath);
        const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
      } catch {
        // Serve 404.html
        try {
          const notFound = await readFile(resolve(distDir, '404.html'));
          res.writeHead(404, { 'Content-Type': 'text/html' });
          res.end(notFound);
        } catch {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not found');
        }
      }
    })();
  });

  if ((await claimPort(server, port)) === 'in-use') {
    console.error(portInUseMessage(port));
    process.exitCode = 1;
    return;
  }

  // Initial build
  console.log(
    clean
      ? 'Obscura dev — clean initial build…\n'
      : 'Obscura dev — initial build…\n',
  );
  try {
    const result = await build(projectDir, { clean, onEvent });
    for (const notice of result.notices) console.log(`ℹ ${notice}`);
    console.log(
      `✓ Built ${String(result.pageCount)} pages in ${String(result.durationMs)}ms\n`,
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown error';
    console.error(`✗ Initial build failed: ${msg}\n`);
  }

  // Watch for changes
  let rebuilding = false;

  const watcher = chokidar.watch(
    [
      resolve(projectDir, 'site', 'content'),
      resolve(projectDir, 'site', 'config'),
      resolve(projectDir, 'site', 'themes'),
      resolve(projectDir, 'themes'),
    ],
    {
      ignoreInitial: true,
      ignored: /(^|[\\/])\../,
      awaitWriteFinish: { stabilityThreshold: 200, pollInterval: 50 },
    },
  );

  const rebuild = async (changedPath: string): Promise<void> => {
    if (rebuilding) return;
    rebuilding = true;
    console.log(`\n↻ Change detected: ${changedPath}`);
    try {
      const result = await build(projectDir, { onEvent });
      for (const notice of result.notices) console.log(`ℹ ${notice}`);
      console.log(
        `✓ Rebuilt ${String(result.pageCount)} pages in ${String(result.durationMs)}ms`,
      );
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'unknown error';
      console.error(`✗ Rebuild failed: ${msg}`);
    }
    rebuilding = false;
  };

  watcher.on('change', (path) => void rebuild(path));
  watcher.on('add', (path) => void rebuild(path));
  watcher.on('unlink', (path) => void rebuild(path));

  console.log(`⦿ Serving at http://localhost:${String(port)}/`);
  console.log('  Watching for changes… (Ctrl+C to stop)\n');
}

void main();
