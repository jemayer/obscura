import { describe, it, expect, afterAll } from 'vitest';
import { loadSiteConfig } from '../src/config.js';
import { resolve } from 'node:path';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';

async function makeTempSite(yaml: string): Promise<string> {
  const dir = await mkdtemp(resolve(tmpdir(), 'obscura-subtitle-'));
  const configDir = resolve(dir, 'site', 'config');
  await mkdir(configDir, { recursive: true });
  await writeFile(resolve(configDir, 'site.yaml'), yaml);
  return dir;
}

describe('subtitle config parsing', () => {
  const dirs: string[] = [];

  async function loadWith(yaml: string) {
    const dir = await makeTempSite(yaml);
    dirs.push(dir);
    return loadSiteConfig(dir);
  }

  afterAll(async () => {
    for (const d of dirs) await rm(d, { recursive: true, force: true });
  });

  it('parses subtitle when present', async () => {
    const config = await loadWith(
      'base_url: https://example.com\ntitle: Test\nsubtitle: "Landscapes & Portraits"\n',
    );
    expect(config.subtitle).toBe('Landscapes & Portraits');
  });

  it('returns undefined when subtitle is absent', async () => {
    const config = await loadWith(
      'base_url: https://example.com\ntitle: Test\n',
    );
    expect(config.subtitle).toBeUndefined();
  });

  it('returns undefined when subtitle is empty string', async () => {
    const config = await loadWith(
      'base_url: https://example.com\ntitle: Test\nsubtitle: ""\n',
    );
    expect(config.subtitle).toBeUndefined();
  });
});
