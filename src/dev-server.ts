import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { realpath, stat } from 'node:fs/promises';
import type { Server } from 'node:net';
import type { Message } from './messages.js';

/** What the dev server should answer for a request path. */
export type DevRequestResult =
  | { readonly status: 200; readonly filePath: string }
  | { readonly status: 400 }
  | { readonly status: 404 };

/**
 * Map a request URL to a file in dist/ (based on macintux's fix for issue #4):
 * strip the query string and base_path, decode the path once — browsers send
 * `/tags/%E6%9D%B1%E4%BA%AC/` for `/tags/東京/` — serve index.html for
 * directories, and never serve anything outside dist/.
 */
export async function resolveDevRequest(
  requestUrl: string,
  basePath: string,
  distDir: string,
): Promise<DevRequestResult> {
  let pathname = requestUrl.split('?', 1)[0] ?? '/';
  if (
    basePath &&
    (pathname === basePath || pathname.startsWith(`${basePath}/`))
  ) {
    pathname = pathname.slice(basePath.length) || '/';
  }

  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    return { status: 400 };
  }

  let filePath = resolve(distDir, `.${pathname}`);
  if (!extname(filePath)) {
    filePath = resolve(filePath, 'index.html');
  }

  try {
    // realpath also resolves symlinks, so a link can't point outside dist/.
    const [root, target] = await Promise.all([
      realpath(distDir),
      realpath(filePath),
    ]);
    const relativePath = relative(root, target);
    if (
      relativePath === '..' ||
      relativePath.startsWith(`..${sep}`) ||
      isAbsolute(relativePath)
    ) {
      return { status: 404 };
    }
    const info = await stat(target);
    return info.isFile() ? { status: 200, filePath: target } : { status: 404 };
  } catch {
    return { status: 404 };
  }
}

/**
 * Start listening on `port`. A port another program already holds (usually a
 * second `npm run dev` started by accident) is answered with 'in-use' instead
 * of an unhandled error event; any other listen error is rejected.
 */
export function claimPort(
  server: Server,
  port: number,
): Promise<'listening' | 'in-use'> {
  return new Promise((done, fail) => {
    const onError = (error: NodeJS.ErrnoException): void => {
      server.off('listening', onListening);
      if (error.code === 'EADDRINUSE') done('in-use');
      else fail(error);
    };
    const onListening = (): void => {
      server.off('error', onError);
      done('listening');
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port);
  });
}

/** What `npm run dev` says when its port is taken. */
export function portInUseMessage(port: number): Message {
  const p = String(port);
  return {
    kind: 'error',
    text: `Port ${p} is already in use. Is another \`npm run dev\` running?`,
    details: [
      `Use that one (http://localhost:${p}/), or stop it with Ctrl+C in its terminal.`,
    ],
  };
}
