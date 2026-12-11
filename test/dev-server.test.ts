import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { resolve, join } from 'node:path';
import {
  mkdir,
  mkdtemp,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolveDevRequest } from '../src/dev-server.js';

let root: string;
let distDir: string;

beforeAll(async () => {
  // realpath: on macOS, tmpdir() is a symlink (/var → /private/var).
  root = await realpath(await mkdtemp(join(tmpdir(), 'obscura-dev-')));
  distDir = resolve(root, 'dist');
  await mkdir(resolve(distDir, 'tags', '東京'), { recursive: true });
  await mkdir(resolve(distDir, 'assets', 'images', 'city'), {
    recursive: true,
  });
  await writeFile(resolve(distDir, 'index.html'), 'home');
  await writeFile(resolve(distDir, 'tags', '東京', 'index.html'), 'tokyo');
  await writeFile(
    resolve(distDir, 'assets', 'images', 'city', 'with space-400w.webp'),
    'img',
  );
  await writeFile(resolve(root, 'secret.txt'), 'secret');
  await symlink(resolve(root, 'secret.txt'), resolve(distDir, 'escape.txt'));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('resolveDevRequest', () => {
  it('serves index.html for the root and for directories', async () => {
    expect(await resolveDevRequest('/', '', distDir)).toEqual({
      status: 200,
      filePath: resolve(distDir, 'index.html'),
    });
  });

  it('decodes percent-encoded paths (non-Latin slugs, spaces)', async () => {
    expect(
      await resolveDevRequest('/tags/%E6%9D%B1%E4%BA%AC/', '', distDir),
    ).toEqual({
      status: 200,
      filePath: resolve(distDir, 'tags', '東京', 'index.html'),
    });
    expect(
      await resolveDevRequest(
        '/assets/images/city/with%20space-400w.webp',
        '',
        distDir,
      ),
    ).toMatchObject({ status: 200 });
  });

  it('ignores the query string', async () => {
    expect(await resolveDevRequest('/?v=123', '', distDir)).toMatchObject({
      status: 200,
    });
  });

  it('strips base_path only as a whole path segment', async () => {
    expect(
      await resolveDevRequest(
        '/portfolio/tags/%E6%9D%B1%E4%BA%AC/',
        '/portfolio',
        distDir,
      ),
    ).toMatchObject({ status: 200 });
    expect(
      await resolveDevRequest('/portfolio', '/portfolio', distDir),
    ).toMatchObject({
      status: 200,
    });
    // "/portfolios/" must not be treated as "/portfolio" + "s/"
    expect(
      await resolveDevRequest('/portfolios/', '/portfolio', distDir),
    ).toEqual({ status: 404 });
  });

  it('rejects malformed percent-encoding', async () => {
    expect(await resolveDevRequest('/%E6%9D', '', distDir)).toEqual({
      status: 400,
    });
  });

  it('returns 404 for missing files', async () => {
    expect(await resolveDevRequest('/nope/', '', distDir)).toEqual({
      status: 404,
    });
  });

  it('never serves files outside dist/', async () => {
    expect(await resolveDevRequest('/../secret.txt', '', distDir)).toEqual({
      status: 404,
    });
    expect(await resolveDevRequest('/%2E%2E/secret.txt', '', distDir)).toEqual({
      status: 404,
    });
    // A symlink inside dist/ pointing outside it
    expect(await resolveDevRequest('/escape.txt', '', distDir)).toEqual({
      status: 404,
    });
  });
});
