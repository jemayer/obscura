import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { realpath, stat } from 'node:fs/promises';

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
