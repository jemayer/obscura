/**
 * The site language (`language` in site.yaml): what pages declare in
 * <html lang> and the feed in <language>. The theme contract checks that every
 * built-in theme writes it; this file covers reading and recovering it.
 */
import { describe, it, expect, afterAll } from 'vitest';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { loadSiteConfig, loadSiteConfigWithNotices } from '../src/config.js';
import { renderMessage } from '../src/messages.js';
import { buildFixtureWithTheme, removeWorkDir } from './helpers/themes.js';
import { parseHomepage } from '../src/recover/parse-site.js';
import type { SiteConfig } from '../src/types.js';

const dirs: string[] = [];

afterAll(async () => {
  await Promise.all(dirs.map((d) => rm(d, { recursive: true, force: true })));
});

async function siteWith(extra: string): Promise<string> {
  const dir = await mkdtemp(resolve(tmpdir(), 'obscura-language-'));
  dirs.push(dir);
  const configDir = resolve(dir, 'site', 'config');
  await mkdir(configDir, { recursive: true });
  await writeFile(
    resolve(configDir, 'site.yaml'),
    `base_url: https://example.com\ntitle: Test\n${extra}`,
  );
  return dir;
}

async function loadWith(extra: string): Promise<SiteConfig> {
  return loadSiteConfig(await siteWith(extra));
}

describe('site language in site.yaml', () => {
  it('is English when not set', async () => {
    expect((await loadWith('')).language).toBe('en');
  });

  it('reads a language tag', async () => {
    expect((await loadWith('language: de\n')).language).toBe('de');
  });

  it('writes the tag in its canonical form', async () => {
    expect((await loadWith('language: de-ch\n')).language).toBe('de-CH');
  });

  it('treats an empty value as not set', async () => {
    expect((await loadWith('language: ""\n')).language).toBe('en');
  });

  it('refuses a malformed tag and names the right form', async () => {
    await expect(loadWith('language: de_DE\n')).rejects.toThrow(
      /language.*"de_DE".*de-DE/su,
    );
  });

  it.each(['xx', 'klingon', 'de-XX', 'und'])(
    'refuses %s, which is no known language',
    async (tag) => {
      await expect(loadWith(`language: ${tag}\n`)).rejects.toThrow(
        new RegExp(`language.*"${tag}"`, 'su'),
      );
    },
  );

  it.each(['nds', 'gsw', 'de-AT', 'zh-Hant-TW', 'ca-ES-valencia'])(
    'accepts %s, a real if rarer language tag',
    async (tag) => {
      expect((await loadWith(`language: ${tag}\n`)).language).toBe(tag);
    },
  );

  it('refuses a value that is not text', async () => {
    await expect(loadWith('language: 42\n')).rejects.toThrow(/language/u);
  });
});

describe('the notice when no language is set', () => {
  it('says the site falls back to English', async () => {
    const { notices } = await loadSiteConfigWithNotices(await siteWith(''));
    expect(notices.map(renderMessage)).toEqual([
      expect.stringMatching(/No language set.*falling back to "en"/su),
    ]);
  });

  it('puts the advice on its own indented line', async () => {
    const { notices } = await loadSiteConfigWithNotices(await siteWith(''));
    expect(renderMessage(notices[0]!)).toMatch(
      /as a default\.\n {2}Add language: \(en, de, de-CH, …\) to declare/u,
    );
  });

  it('stays quiet when a language is set, English included', async () => {
    for (const extra of ['language: de\n', 'language: en\n']) {
      const { notices } = await loadSiteConfigWithNotices(
        await siteWith(extra),
      );
      expect(notices, extra).toEqual([]);
    }
  });

  it('reaches the build result, so every build shows it', async () => {
    const unset = await buildFixtureWithTheme('editorial');
    const set = await buildFixtureWithTheme('editorial', {
      siteYaml: { language: 'de' },
    });
    try {
      expect(unset.result.messages.map(renderMessage)).toEqual([
        expect.stringMatching(/No language set/u),
      ]);
      expect(set.result.messages).toEqual([]);
    } finally {
      await removeWorkDir(unset.workDir);
      await removeWorkDir(set.workDir);
    }
  }, 60_000);
});

describe('recovering the site language', () => {
  const homepage = (lang: string): string =>
    `<!DOCTYPE html><html${lang}><head><title>Test</title>` +
    '<meta property="og:url" content="https://example.com/"></head>' +
    '<body><header><div class="site-title"><a href="/">Test</a></div></header></body></html>';

  it('reads the language from the homepage', () => {
    const result = parseHomepage(homepage(' lang="de"'), 'editorial');
    expect(result.value.language).toBe('de');
    expect(result.warnings).toEqual([]);
  });

  it('leaves English out, as it is the default', () => {
    const result = parseHomepage(homepage(' lang="en"'), 'editorial');
    expect(result.value.language).toBeUndefined();
  });

  it('leaves the language out when the page declares none', () => {
    const result = parseHomepage(homepage(''), 'editorial');
    expect(result.value.language).toBeUndefined();
  });

  it('skips an unknown language with a warning', () => {
    const result = parseHomepage(homepage(' lang="xx"'), 'editorial');
    expect(result.value.language).toBeUndefined();
    expect(result.warnings[0]?.message).toMatch(/"xx"/u);
  });

  it('skips a malformed language with a warning', () => {
    const result = parseHomepage(homepage(' lang="de_DE"'), 'editorial');
    expect(result.value.language).toBeUndefined();
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]?.message).toMatch(/de_DE/u);
  });
});
