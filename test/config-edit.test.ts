import { afterEach, describe, expect, it } from 'vitest';
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { parse } from 'yaml';
import {
  allowConfigEditsWarning,
  BACKUP_KEEP,
  createGalleryToggle,
  galleryToggledText,
  type GalleryToggle,
  parseAllowConfigEdits,
} from '../src/config-edit.js';
import { loadSiteConfigWithNotices } from '../src/config.js';
import { renderMessage } from '../src/messages.js';

// allow_config_edits protects everything below site/config/ (obscura-qtes,
// ADR-022). Unlike listed, an unreadable value turns edits off.

const dirs: string[] = [];
afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })),
  );
});

async function project(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'obscura-config-edit-'));
  dirs.push(dir);
  await mkdir(resolve(dir, 'site', 'config'), { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    await writeFile(resolve(dir, 'site', 'config', name), content);
  }
  return dir;
}

describe('parseAllowConfigEdits', () => {
  it('is on for an empty file, no key and true', () => {
    expect(parseAllowConfigEdits(undefined)).toBe('on');
    expect(parseAllowConfigEdits(null)).toBe('on');
    expect(parseAllowConfigEdits({})).toBe('on');
    expect(parseAllowConfigEdits({ allow_config_edits: true })).toBe('on');
  });

  it('is off for false', () => {
    expect(parseAllowConfigEdits({ allow_config_edits: false })).toBe('off');
  });

  it.each([['no'], ['false'], ['true'], [0], [1], [null]])(
    'is unreadable for allow_config_edits: %j',
    (value) => {
      expect(parseAllowConfigEdits({ allow_config_edits: value })).toBe(
        'unreadable',
      );
    },
  );

  it('is unreadable when site.yaml is not a mapping', () => {
    expect(parseAllowConfigEdits([1, 2])).toBe('unreadable');
    expect(parseAllowConfigEdits('text')).toBe('unreadable');
  });
});

describe('allowConfigEditsWarning', () => {
  it('says the value must be a boolean and that edits are off', () => {
    expect(renderMessage(allowConfigEditsWarning('no'))).toBe(
      '⚠ site/config/site.yaml: allow_config_edits "no" counts as false.\n' +
        '  Configuration changes are off. Write true to allow them.',
    );
  });
});

describe('loadSiteConfigWithNotices: allow_config_edits', () => {
  it('turns edits off and warns for an unreadable value', async () => {
    const dir = await project({
      'site.yaml': 'title: Test\nallow_config_edits: no\n',
    });
    const loaded = await loadSiteConfigWithNotices(dir);
    expect(loaded.config.allow_config_edits).toBe(false);
    expect(loaded.configEdits).toBe('unreadable');
    expect(loaded.warnings).toContainEqual(allowConfigEditsWarning('no'));
    expect(loaded.configEditsValue).toBe('no');
  });

  it('turns edits off and warns when site.yaml is a list', async () => {
    const dir = await project({ 'site.yaml': '- a\n- b\n' });
    const loaded = await loadSiteConfigWithNotices(dir);
    expect(loaded.config.allow_config_edits).toBe(false);
    expect(loaded.configEdits).toBe('unreadable');
    expect(loaded.warnings).toHaveLength(1);
  });

  it('keeps edits on for an empty site.yaml', async () => {
    const dir = await project({ 'site.yaml': '' });
    const loaded = await loadSiteConfigWithNotices(dir);
    expect(loaded.config.allow_config_edits).toBe(true);
    expect(loaded.configEdits).toBe('on');
    expect(loaded.warnings).toEqual([]);
  });

  it('keeps edits on without the key, off with false', async () => {
    const on = await loadSiteConfigWithNotices(
      await project({ 'site.yaml': 'title: Test\n' }),
    );
    expect(on.config.allow_config_edits).toBe(true);
    expect(on.warnings).toEqual([]);
    const off = await loadSiteConfigWithNotices(
      await project({
        'site.yaml': 'title: Test\nallow_config_edits: false\n',
      }),
    );
    expect(off.config.allow_config_edits).toBe(false);
    expect(off.configEdits).toBe('off');
    expect(off.warnings).toEqual([]);
  });
});

interface GalleryItem {
  readonly slug?: unknown;
  readonly listed?: unknown;
  readonly layout?: unknown;
}

const GALLERIES = `# My galleries
galleries:
  - slug: street
    title: "Street: Berlin"
    layout: grid

  # Holiday photos
  - slug: landscapes
    title: Landscapes
`;

async function galleriesProject(yaml = GALLERIES): Promise<{
  dir: string;
  path: string;
}> {
  const dir = await project({ 'galleries.yaml': yaml });
  return { dir, path: resolve(dir, 'site', 'config', 'galleries.yaml') };
}

function entry(text: string, slug: string): GalleryItem {
  const doc = parse(text) as { galleries: GalleryItem[] };
  const found = doc.galleries.find((g) => g.slug === slug);
  if (!found) throw new Error(`no ${slug}`);
  return found;
}

/** One change through the guarded toggle, the only way to write there. */
async function setListed(
  galleriesPath: string,
  slug: string,
  listed: boolean,
): Promise<void> {
  await createGalleryToggle({
    projectDir: resolve(dirname(galleriesPath), '..', '..'),
    setting: 'on',
    hasGalleryList: true,
  }).setListed(slug, listed);
}

describe('setListed', () => {
  it('unlists one gallery and keeps comments and other keys', async () => {
    const { path } = await galleriesProject();
    await setListed(path, 'street', false);
    const text = await readFile(path, 'utf8');
    expect(entry(text, 'street').listed).toBe(false);
    expect(entry(text, 'street').layout).toBe('grid');
    expect(entry(text, 'landscapes').listed).toBeUndefined();
    expect(text).toContain('# My galleries');
    expect(text).toContain('# Holiday photos');
  });

  it('leaves the file byte for byte as it was after unlist and list', async () => {
    const { path } = await galleriesProject();
    await setListed(path, 'street', false);
    await setListed(path, 'street', true);
    expect(await readFile(path, 'utf8')).toBe(GALLERIES);
  });

  it('replaces an unreadable listed', async () => {
    const { path } = await galleriesProject(
      'galleries:\n  - slug: street\n    title: Street\n    listed: 0\n',
    );
    await setListed(path, 'street', false);
    expect(entry(await readFile(path, 'utf8'), 'street').listed).toBe(false);
    await setListed(path, 'street', true);
    expect(entry(await readFile(path, 'utf8'), 'street')).not.toHaveProperty(
      'listed',
    );
  });

  it('changes only the first entry of a duplicate slug', async () => {
    const { path } = await galleriesProject(
      'galleries:\n  - slug: street\n    title: A\n  - slug: street\n    title: B\n',
    );
    await setListed(path, 'street', false);
    const doc = parse(await readFile(path, 'utf8')) as {
      galleries: GalleryItem[];
    };
    expect(doc.galleries[0]?.listed).toBe(false);
    expect(doc.galleries[1]?.listed).toBeUndefined();
  });

  it('writes what was asked, not the opposite of the file', async () => {
    const { path } = await galleriesProject(
      'galleries:\n  - slug: street\n    title: Street\n    listed: false\n',
    );
    await setListed(path, 'street', false);
    expect(entry(await readFile(path, 'utf8'), 'street').listed).toBe(false);
  });

  it('rejects a file without a galleries list', async () => {
    const { path } = await galleriesProject('# nothing\n');
    await expect(setListed(path, 'street', false)).rejects.toThrow(
      'galleries.yaml has no galleries list',
    );
  });

  it('rejects an unknown slug', async () => {
    const { path } = await galleriesProject();
    await expect(setListed(path, 'nope', false)).rejects.toThrow(
      'no gallery "nope" in galleries.yaml',
    );
  });
});

describe('backups of galleries.yaml', () => {
  const toggleIn = (projectDir: string): GalleryToggle =>
    createGalleryToggle({
      projectDir,
      setting: 'on',
      hasGalleryList: true,
      now: () => new Date(2026, 11, 28, 16, 30, 12),
    });

  it('copies the file into .backups with a local time stamp', async () => {
    const { dir } = await galleriesProject();
    await toggleIn(dir).setListed('street', false);
    expect(
      await readFile(
        resolve(dir, 'site/config/.backups/galleries-20261228-163012.yaml'),
        'utf8',
      ),
    ).toBe(GALLERIES);
  });

  it(`keeps the newest ${String(BACKUP_KEEP)} and touches nothing else`, async () => {
    const { dir } = await galleriesProject();
    const backups = resolve(dir, 'site/config/.backups');
    await mkdir(backups);
    for (let day = 1; day <= 8; day++) {
      await writeFile(
        resolve(
          backups,
          `galleries-202612${String(day).padStart(2, '0')}-000000.yaml`,
        ),
        'old',
      );
    }
    await writeFile(resolve(backups, 'notes.txt'), 'mine');
    await writeFile(resolve(backups, 'site-20261201-000000.yaml'), 'site');
    expect(await toggleIn(dir).setListed('street', false)).toEqual({
      backedUp: true,
      oldBackupsLeft: false,
    });
    const names = (await readdir(backups)).sort();
    expect(names.filter((n) => n.startsWith('galleries-'))).toEqual([
      'galleries-20261203-000000.yaml',
      'galleries-20261204-000000.yaml',
      'galleries-20261205-000000.yaml',
      'galleries-20261206-000000.yaml',
      'galleries-20261207-000000.yaml',
      'galleries-20261208-000000.yaml',
      'galleries-20261228-163012.yaml',
    ]);
    expect(names).toContain('notes.txt');
    expect(names).toContain('site-20261201-000000.yaml');
  });

  it('changes the file even if an old backup cannot be deleted', async () => {
    const { dir, path } = await galleriesProject();
    const backups = resolve(dir, 'site/config/.backups');
    await mkdir(backups);
    // A folder under a backup's name: deleting it as a file fails.
    await mkdir(resolve(backups, 'galleries-20261201-000000.yaml'));
    for (let day = 2; day <= 9; day++) {
      await writeFile(
        resolve(backups, `galleries-2026120${String(day)}-000000.yaml`),
        'old',
      );
    }
    const toggle = toggleIn(dir);
    expect(await toggle.setListed('street', false)).toEqual({
      backedUp: true,
      oldBackupsLeft: true,
    });
    expect(entry(await readFile(path, 'utf8'), 'street').listed).toBe(false);
    // The others beyond the newest seven are gone all the same.
    const names = await readdir(backups);
    expect(names).toHaveLength(BACKUP_KEEP + 1);
    expect(names).not.toContain('galleries-20261202-000000.yaml');
    // Said once: the next change makes no backup.
    expect(await toggle.setListed('street', true)).toEqual({
      backedUp: false,
      oldBackupsLeft: false,
    });
  });
});

describe('galleryToggledText', () => {
  it('says what changed, and about the backup when one was made', () => {
    const none = { backedUp: false, oldBackupsLeft: false };
    expect(galleryToggledText('Street', true, none)).toBe(
      'Listed Street again.',
    );
    expect(
      galleryToggledText('Street', false, { ...none, backedUp: true }),
    ).toBe(
      'Unlisted Street: no longer on the gallery overview.\n' +
        'Original galleries.yaml backed up to site/config/.backups/',
    );
    expect(
      galleryToggledText('Street', false, {
        backedUp: true,
        oldBackupsLeft: true,
      }),
    ).toBe(
      'Unlisted Street: no longer on the gallery overview.\n' +
        'Original galleries.yaml backed up to site/config/.backups/\n' +
        'Older backups there could not be deleted.',
    );
  });
});

describe('createGalleryToggle', () => {
  const OFF_TEXT =
    'Changing galleries.yaml is turned off (allow_config_edits in site.yaml).';
  const UNREADABLE_TEXT =
    'allow_config_edits in site.yaml is "no": configuration changes are off.';

  it('backs up once per session, then writes', async () => {
    const { dir, path } = await galleriesProject();
    const toggle = createGalleryToggle({
      projectDir: dir,
      setting: 'on',
      hasGalleryList: true,
      now: () => new Date(2026, 11, 28, 16, 30, 12),
    });
    expect(toggle.blocked).toBeUndefined();
    expect((await toggle.setListed('street', false)).backedUp).toBe(true);
    expect((await toggle.setListed('street', true)).backedUp).toBe(false);
    expect(await readdir(resolve(dir, 'site/config/.backups'))).toEqual([
      'galleries-20261228-163012.yaml',
    ]);
    expect(await readFile(path, 'utf8')).toBe(GALLERIES);
  });

  it('writes nothing when edits are off', async () => {
    const { dir, path } = await galleriesProject();
    const toggle = createGalleryToggle({
      projectDir: dir,
      setting: 'off',
      hasGalleryList: true,
    });
    expect(toggle.blocked).toBe(OFF_TEXT);
    await expect(toggle.setListed('street', false)).rejects.toThrow(OFF_TEXT);
    expect(await readFile(path, 'utf8')).toBe(GALLERIES);
    expect(await readdir(resolve(dir, 'site/config'))).toEqual([
      'galleries.yaml',
    ]);
  });

  it('explains an unreadable setting when h is pressed', async () => {
    const { dir } = await galleriesProject();
    const toggle = createGalleryToggle({
      projectDir: dir,
      setting: 'unreadable',
      settingValue: 'no',
      hasGalleryList: true,
    });
    expect(toggle.blocked).toBe(UNREADABLE_TEXT);
  });

  it('has nothing to change without a galleries list', async () => {
    const { dir } = await galleriesProject('# nothing\n');
    const toggle = createGalleryToggle({
      projectDir: dir,
      setting: 'on',
      hasGalleryList: false,
    });
    expect(toggle.blocked).toBe(
      'galleries.yaml has no galleries list to change.',
    );
  });

  it('does not write galleries.yaml when the backup fails', async () => {
    const { dir, path } = await galleriesProject();
    await writeFile(resolve(dir, 'site/config/.backups'), 'not a folder');
    const toggle = createGalleryToggle({
      projectDir: dir,
      setting: 'on',
      hasGalleryList: true,
    });
    await expect(toggle.setListed('street', false)).rejects.toThrow();
    expect(await readFile(path, 'utf8')).toBe(GALLERIES);
  });
});

describe('setListed keeps every other byte (review finding)', () => {
  const roundTrip = async (yaml: string, slug: string): Promise<string> => {
    const { path } = await galleriesProject(yaml);
    await setListed(path, slug, false);
    const unlisted = await readFile(path, 'utf8');
    expect(entry(unlisted, slug).listed).toBe(false);
    await setListed(path, slug, true);
    return unlisted;
  };
  const after = async (yaml: string, slug: string): Promise<string> => {
    const { path } = await galleriesProject(yaml);
    await setListed(path, slug, false);
    await setListed(path, slug, true);
    return readFile(path, 'utf8');
  };

  const LONG = `galleries:
  - slug: street
    title: 'Post Assets'   # trailing comment with extra spaces
    description: "A very long description of the gallery that goes on well beyond eighty characters, as descriptions do"
    tags: [x,   y]
  - slug: other
    title: Other
    note: >-
      folded text
      over two lines
`;

  it('keeps long lines, comment spacing, flow lists and block scalars', async () => {
    const unlisted = await roundTrip(LONG, 'street');
    expect(unlisted).toBe(
      LONG.replace(
        '    tags: [x,   y]\n',
        '    tags: [x,   y]\n    listed: false\n',
      ),
    );
    expect(await after(LONG, 'street')).toBe(LONG);
  });

  it('keeps an unindented sequence as it is', async () => {
    const yaml = 'galleries:\n- slug: a\n  title: A\n- slug: b\n  title: B\n';
    expect(await roundTrip(yaml, 'a')).toBe(
      'galleries:\n- slug: a\n  title: A\n  listed: false\n- slug: b\n  title: B\n',
    );
    expect(await after(yaml, 'a')).toBe(yaml);
  });

  it('edits a flow map entry in place', async () => {
    const yaml =
      'galleries:\n  - {slug: a, title: A}\n  - slug: b\n    title: B\n';
    expect(await roundTrip(yaml, 'a')).toBe(
      'galleries:\n  - {slug: a, title: A, listed: false}\n  - slug: b\n    title: B\n',
    );
    expect(await after(yaml, 'a')).toBe(yaml);
  });

  it('replaces an empty or unreadable value in place', async () => {
    const empty = 'galleries:\n  - slug: a\n    listed:\n    title: A\n';
    const { path } = await galleriesProject(empty);
    await setListed(path, 'a', false);
    expect(await readFile(path, 'utf8')).toBe(
      'galleries:\n  - slug: a\n    listed: false\n    title: A\n',
    );
    await setListed(path, 'a', true);
    expect(await readFile(path, 'utf8')).toBe(
      'galleries:\n  - slug: a\n    title: A\n',
    );
  });

  it('removes listed when it is the first key of the entry', async () => {
    const yaml = 'galleries:\n  - listed: false\n    slug: a\n    title: A\n';
    const { path } = await galleriesProject(yaml);
    await setListed(path, 'a', true);
    expect(await readFile(path, 'utf8')).toBe(
      'galleries:\n  - slug: a\n    title: A\n',
    );
  });

  it('keeps Windows line endings', async () => {
    const yaml = 'galleries:\r\n  - slug: a\r\n    title: A\r\n';
    expect(await roundTrip(yaml, 'a')).toBe(
      'galleries:\r\n  - slug: a\r\n    title: A\r\n    listed: false\r\n',
    );
    expect(await after(yaml, 'a')).toBe(yaml);
  });

  it("keeps every other line of the example site's galleries.yaml", async () => {
    const yaml = await readFile(
      resolve(
        import.meta.dirname,
        '..',
        'examples/default-site/site/config/galleries.yaml',
      ),
      'utf8',
    );
    const slugs = (
      parse(yaml) as { galleries: { slug: string }[] }
    ).galleries.map((g) => g.slug);
    // Listing again removes the key, so an explicit `listed: true` goes;
    // every other line stays exactly as it was.
    const withoutListed = (text: string): string =>
      text.replace(/^ *listed: (?:true|false)\n/gmu, '');
    for (const slug of slugs) {
      expect(withoutListed(await after(yaml, slug))).toBe(withoutListed(yaml));
    }
  });
});
