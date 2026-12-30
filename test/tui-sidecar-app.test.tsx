import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Message } from '../src/messages.js';
import type { Instance } from 'ink';
import { SidecarApp, type SidecarAppProps } from '../src/tui/sidecar-app.js';
import type {
  SidecarEditTarget,
  SidecarEdits,
  SidecarSnapshot,
} from '../src/sidecar-edit.js';
import type { GalleryEntry } from '../src/types.js';
import type { GalleryToggle } from '../src/config-edit.js';
import { renderSized, type SizedRender } from './helpers/ink-render.js';
import { KEYS, press, settle, type } from './helpers/tui-keys.js';

function target(
  name: string,
  values: Partial<SidecarSnapshot> = {},
  gallery = 'land',
): SidecarEditTarget {
  return {
    photoPath: `/p/${name}.jpg`,
    sidecarPath: `/p/${name}.yaml`,
    gallerySlug: gallery,
    filename: `${name}.jpg`,
    currentValues: {
      title: '',
      location: '',
      caption: '',
      tags: [],
      ...values,
    },
  };
}

const COMPLETE = {
  title: 'Done',
  location: 'Hamburg, Germany',
  caption: 'c',
  tags: ['street'],
};

const GALLERY = (slug: string): GalleryEntry => ({
  slug,
  title: slug.toUpperCase(),
  listed: true,
});

let mounted: Instance | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
});

interface Harness extends SizedRender {
  readonly writes: [string, SidecarEdits][];
  readonly onExit: ReturnType<typeof vi.fn>;
  readonly frame: () => string;
}

async function start(
  targets: readonly SidecarEditTarget[],
  props: Partial<SidecarAppProps> = {},
  size: readonly [number, number] = [120, 40],
): Promise<Harness> {
  const writes: [string, SidecarEdits][] = [];
  const onExit = vi.fn();
  const r = renderSized(
    <SidecarApp
      galleries={[GALLERY('land')]}
      preselected={['land']}
      initialFilter="all"
      loadTargets={() => Promise.resolve(targets)}
      allTargets={targets}
      defaultLicense="all-rights-reserved"
      preview="none"
      cellRatio={2}
      write={(path, edits) => {
        writes.push([path, edits]);
        return Promise.resolve();
      }}
      writeRaw={() => undefined}
      onExit={onExit}
      {...props}
    />,
    size[0],
    size[1],
  );
  mounted = r.instance;
  await settle(60);
  return { ...r, writes, onExit, frame: r.lastFrame };
}

const PHOTOS = [
  target('alpha', { location: 'Hamburg, Germany', tags: ['street', 'people'] }),
  target('beta'),
  target('gamma', COMPLETE),
];

describe('SidecarApp', () => {
  it('↓ moves to the next photo and saves the edits of the one left', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.tab); // into Title
    await type(h.stdin, 'Alpha');
    await press(h.stdin, KEYS.escape, KEYS.down);
    expect(h.writes).toEqual([['/p/alpha.yaml', { title: 'Alpha' }]]);
    expect(h.frame()).toMatch(/Photo 2 of 3|2 of 3/u);
  });

  it('↑ goes back and shows the saved values', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'Alpha');
    await press(h.stdin, KEYS.escape, KEYS.down, KEYS.up);
    expect(h.frame()).toContain('Alpha');
    expect(h.frame()).toMatch(/1 of 3/u);
  });

  it('u undoes the last save and selects that photo', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'Alpha');
    await press(h.stdin, KEYS.escape, KEYS.down, 'u');
    expect(h.writes.at(-1)).toEqual(['/p/alpha.yaml', { title: '' }]);
    expect(h.frame()).toMatch(/1 of 3/u);
  });

  it('p copies location and tags from the previous photo', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.down, 'p', KEYS.down);
    expect(h.writes).toEqual([
      [
        '/p/beta.yaml',
        { location: 'Hamburg, Germany', tags: ['street', 'people'] },
      ],
    ]);
  });

  // Fields holding something the editor can't read (ADR-023)
  const ODD_TAGS = {
    location: 'Kiel, Germany',
    tags: ['street'],
    unreadable: [{ field: 'tags', value: 'Berlin: Mitte' }],
  } as const;

  it('shows a field it cannot read as such and never changes it', async () => {
    const h = await start([target('odd', ODD_TAGS)]);
    expect(h.frame()).toMatch(
      /Tags +street · can't be read, fix it in the file/u,
    );
    // Title, Location, Caption, Tags
    await press(h.stdin, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab);
    await type(h.stdin, 'night');
    expect(h.frame()).toContain("Can't change tags here: fix it in odd.yaml");
    expect(h.frame()).not.toContain('night');
    await press(h.stdin, KEYS.enter, KEYS.escape, 'q');
    expect(h.writes).toEqual([]);
  });

  it('the fields around an unreadable one still save', async () => {
    const h = await start([target('odd', ODD_TAGS)]);
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'Odd');
    await press(h.stdin, KEYS.escape, 'q');
    expect(h.writes).toEqual([['/p/odd.yaml', { title: 'Odd' }]]);
  });

  it('p leaves out tags it cannot read, on either photo', async () => {
    const h = await start([
      target('a', ODD_TAGS),
      target('b', { tags: ['own'] }),
      target('c', { unreadable: [{ field: 'tags', value: 'x, y' }] }),
    ]);
    const said = "Copied location from the previous photo (tags can't be read)";
    await press(h.stdin, KEYS.down, 'p');
    expect(h.frame()).toContain(said);
    await press(h.stdin, KEYS.down, 'p');
    expect(h.frame()).toContain(said);
    await press(h.stdin, 'q');
    expect(h.writes).toEqual([
      ['/p/b.yaml', { location: 'Kiel, Germany' }],
      ['/p/c.yaml', { location: 'Kiel, Germany' }],
    ]);
  });

  // Review finding: the blanks of a broken sidecar were copied over
  it('p copies nothing from a photo whose sidecar cannot be read', async () => {
    const h = await start([
      target('a', { problem: 'YAML error in line 1: oops' }),
      target('b', { location: 'Berlin', tags: ['mine'] }),
    ]);
    expect(h.frame()).toContain('YAML error in line 1: oops');
    expect(h.frame()).toMatch(/Listed +can't be read, fix it in the file/u);
    await press(h.stdin, 'h');
    expect(h.frame()).toContain("Can't change listed here: fix it in a.yaml");
    await press(h.stdin, KEYS.down, 'p');
    expect(h.frame()).toContain(
      "Nothing copied: location and tags can't be read",
    );
    await press(h.stdin, 'q');
    expect(h.writes).toEqual([]);
  });

  it('keeps the lines of a caption when text is added', async () => {
    const h = await start([target('a', { caption: 'one\ntwo' })]);
    await press(h.stdin, KEYS.tab, KEYS.tab, KEYS.tab);
    await type(h.stdin, '!');
    await press(h.stdin, KEYS.escape, 'q');
    expect(h.writes).toEqual([['/p/a.yaml', { caption: 'one\ntwo!' }]]);
  });

  it('p says so when nothing can be copied', async () => {
    const h = await start([
      target('a', {
        unreadable: [
          { field: 'location', value: '[a]' },
          { field: 'tags', value: 'x, y' },
        ],
      }),
      target('b'),
    ]);
    await press(h.stdin, KEYS.down, 'p');
    expect(h.frame()).toContain(
      "Nothing copied: location and tags can't be read",
    );
  });

  it('h hides the photo, saved when moving on, and marks it', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, 'h');
    expect(h.frame()).toContain('Hid alpha.jpg');
    expect(h.frame()).toMatch(/alpha\.jpg +⊘ ●/u);
    await press(h.stdin, KEYS.down);
    expect(h.writes).toEqual([['/p/alpha.yaml', { listed: false }]]);
  });

  it('fits 80×24 with the Listed field and a hidden photo marked', async () => {
    const h = await start(
      [target('alpha', { listed: false }), target('beta')],
      {},
      [80, 24],
    );
    const lines = h.frame().split('\n');
    expect(lines.length).toBeLessThanOrEqual(24);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(80);
    expect(h.frame()).toMatch(/Listed +no/u);
    expect(h.frame()).toMatch(/alpha\.jpg +⊘│/u);
    expect(h.frame()).toContain('h hide/show');
  });

  it('at 80×24, the Listed field stays on screen with suggestions open', async () => {
    const places = ['Hamburg', 'Hanover', 'Halle', 'Hagen', 'Hamm', 'Hanau'];
    const targets = [
      target('alpha', { listed: false }),
      ...places.map((p, i) =>
        target(`p${String(i)}`, { location: `${p}, Germany` }),
      ),
    ];
    const h = await start(targets, {}, [80, 24]);
    await press(h.stdin, KEYS.tab, KEYS.tab);
    await type(h.stdin, 'H');
    const lines = h.frame().split('\n');
    expect(lines.length).toBeLessThanOrEqual(24);
    expect(h.frame()).toMatch(/Listed +no/u);
  });

  it('at 80×24, every field stays on screen with a long caption and suggestions', async () => {
    const places = ['Hamburg', 'Hanover', 'Halle', 'Hagen', 'Hamm', 'Hanau'];
    const targets = [
      target('alpha', { title: 'Alpha', caption: 'word '.repeat(60) }),
      ...places.map((p, i) =>
        target(`p${String(i)}`, { location: `${p}, Germany` }),
      ),
    ];
    const h = await start(targets, {}, [80, 24]);
    await press(h.stdin, KEYS.tab, KEYS.tab);
    await type(h.stdin, 'H');
    const frame = h.frame();
    expect(frame.split('\n').length).toBeLessThanOrEqual(24);
    for (const label of [
      'Title +Alpha',
      'Location +H',
      'Caption +word',
      'Tags',
      'Photo by +from EXIF',
      'License +site default',
      'Listed +yes',
      ...places.slice(0, 5),
    ]) {
      expect(frame).toMatch(new RegExp(label, 'u'));
    }
  });

  it('edits the photographer, between tags and license (obscura-umji)', async () => {
    const h = await start([target('solo', { photographer: 'Jane' })]);
    expect(h.frame()).toMatch(/Photo by +Jane/u);
    await press(h.stdin, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab);
    await type(h.stdin, ' Doe');
    await press(h.stdin, KEYS.escape, 'q');
    expect(h.writes).toEqual([['/p/solo.yaml', { photographer: 'Jane Doe' }]]);
  });

  it('suggests photographers, the one above first (obscura-umji)', async () => {
    const h = await start([
      target('a', { photographer: 'Jane Doe' }),
      target('b', { photographer: 'Jane Doe' }),
      target('c', { photographer: 'Kim Lee' }),
      target('d'),
    ]);
    await press(h.stdin, KEYS.down, KEYS.down, KEYS.down);
    await press(h.stdin, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab);
    expect(h.frame()).toMatch(/Kim Lee \(1\)[\s\S]*Jane Doe \(2\)/u);
    await type(h.stdin, 'ja');
    await press(h.stdin, KEYS.enter, KEYS.escape, 'q');
    expect(h.writes).toEqual([['/p/d.yaml', { photographer: 'Jane Doe' }]]);
  });

  it('keeps a photographer as typed with Tab (obscura-umji)', async () => {
    const h = await start([
      target('a'),
      target('b', { photographer: 'Jane Doe' }),
    ]);
    await press(h.stdin, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab);
    await type(h.stdin, 'jane doe');
    await press(h.stdin, KEYS.tab, KEYS.escape, 'q');
    expect(h.writes).toEqual([['/p/a.yaml', { photographer: 'jane doe' }]]);
  });

  it('at 80×24, photographer suggestions fit below a long caption (obscura-umji)', async () => {
    const names = ['Ann', 'Ben', 'Cat', 'Dan', 'Eve'];
    const h = await start(
      [
        target('alpha', { title: 'Alpha', caption: 'word '.repeat(60) }),
        ...names.map((n) => target(`z${n}`, { photographer: `${n} Doe` })),
      ],
      {},
      [80, 24],
    );
    await press(h.stdin, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab);
    for (const label of [
      'Title +Alpha',
      'Caption +word',
      'Photo by +from EXIF',
      ...names.map((n) => `${n} Doe \\(1\\)`),
      'License +site default',
      'Listed +yes',
    ]) {
      expect(h.frame()).toMatch(new RegExp(label, 'u'));
    }
  });

  it('says where an empty photographer comes from (obscura-umji)', async () => {
    const h = await start([target('solo')], { defaultPhotographer: 'Jane' });
    expect(h.frame()).toMatch(/Photo by +from EXIF, or site default \(Jane\)/u);
  });

  it('keeps off a photographer it cannot read (obscura-umji)', async () => {
    const h = await start([
      target('odd', {
        unreadable: [{ field: 'photographer', value: '[a, b]' }],
      }),
    ]);
    expect(h.frame()).toMatch(/Photo by +can't be read, fix it in the file/u);
  });

  it('notes an unreadable listed only while no change to it is pending', async () => {
    const h = await start([target('odd', { listedUnreadable: '"false"' })]);
    const NOTE = `listed: "false" isn't read`;
    expect(h.frame()).toContain(NOTE);
    await press(h.stdin, 'h');
    expect(h.frame()).not.toContain(NOTE);
    await press(h.stdin, 'h');
    // Shown again, but the fix (removing the key) is still pending.
    expect(h.frame()).not.toContain(NOTE);
    await press(h.stdin, 'u');
    expect(h.frame()).toContain(NOTE);
  });

  it('h twice changes nothing; the second says the photo is shown again', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, 'h', 'h');
    expect(h.frame()).toContain('Showing alpha.jpg again');
    await press(h.stdin, KEYS.down);
    expect(h.writes).toEqual([]);
  });

  it('u after a saved hide shows the photo again', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, 'h', KEYS.down, 'u');
    expect(h.writes.at(-1)).toEqual(['/p/alpha.yaml', { listed: true }]);
    expect(h.frame()).not.toContain('⊘');
  });

  it('h does nothing when no photo matches the filter', async () => {
    const h = await start(PHOTOS, { initialFilter: 'hidden' });
    await press(h.stdin, 'h', 'q');
    expect(h.writes).toEqual([]);
  });

  it('the Listed field comes after License; Space toggles it', async () => {
    const h = await start([target('solo', { listed: false })]);
    expect(h.frame()).toMatch(/Listed +no/u);
    await press(h.stdin, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab);
    await press(h.stdin, KEYS.tab, KEYS.tab, ' ', KEYS.escape, 'q');
    expect(h.writes).toEqual([['/p/solo.yaml', { listed: true }]]);
  });

  it('f goes to incomplete photos first, then to each missing field', async () => {
    const h = await start(PHOTOS);
    expect(h.frame()).toMatch(/all photos +3/u);
    await press(h.stdin, 'f');
    expect(h.frame()).toMatch(/incomplete +2 of 3/u);
    await press(h.stdin, 'f');
    expect(h.frame()).toMatch(/missing title +2 of 3/u);
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'Alpha');
    await press(h.stdin, KEYS.escape, KEYS.down);
    expect(h.frame()).toMatch(/2 of 2/u); // alpha still listed
    await press(h.stdin, 'f', 'f', 'f', 'f');
    expect(h.frame()).toMatch(/hidden photos +0 of 3/u);
    await press(h.stdin, 'f');
    expect(h.frame()).toMatch(/all photos +3/u);
  });

  it('starts with incomplete photos when asked to', async () => {
    const h = await start(PHOTOS, { initialFilter: 'incomplete' });
    expect(h.frame()).toMatch(/incomplete +2 of 3/u);
  });

  it('shows incomplete photos per gallery in the picker, with saved changes', async () => {
    const h = await start(PHOTOS, {
      galleries: [GALLERY('land'), GALLERY('street')],
      preselected: [],
    });
    expect(h.frame()).toMatch(/LAND +3 photos .*2 incomplete/u);
    await press(h.stdin, KEYS.enter, KEYS.down, KEYS.tab);
    await type(h.stdin, 'Beta');
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'Kiel');
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'c');
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'sea,');
    await press(h.stdin, KEYS.escape, 'g');
    expect(h.frame()).toMatch(/LAND +3 photos .*1 incomplete/u);
  });

  it('letters typed in a field go into the field', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.tab, KEYS.tab, KEYS.tab); // Caption
    await type(h.stdin, 'qupfg');
    expect(h.frame()).toContain('qupfg');
    expect(h.onExit).not.toHaveBeenCalled();
    expect(h.writes).toEqual([]);
  });

  it('q saves pending edits and exits with changed: true', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'Alpha');
    await press(h.stdin, KEYS.escape, 'q');
    await settle(60);
    expect(h.writes).toEqual([['/p/alpha.yaml', { title: 'Alpha' }]]);
    expect(h.onExit).toHaveBeenCalledWith({ changed: true, failed: [] });
  });

  it('q without edits exits with changed: false', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, 'q');
    await settle(60);
    expect(h.onExit).toHaveBeenCalledWith({ changed: false, failed: [] });
  });

  it('Ctrl+C saves pending edits before exiting, even inside a field', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'Alpha');
    await press(h.stdin, KEYS.ctrlC);
    await settle(60);
    expect(h.writes).toEqual([['/p/alpha.yaml', { title: 'Alpha' }]]);
    expect(h.onExit).toHaveBeenCalledWith({ changed: true, failed: [] });
  });

  it('shows a size message below 80×24 and recovers when enlarged', async () => {
    const h = await start(PHOTOS);
    h.resize(70, 20);
    await settle(60);
    expect(h.frame()).toContain('80×24');
    h.resize(120, 40);
    await settle(60);
    expect(h.frame()).toMatch(/1 of 3/u);
  });

  it('asks for galleries when there are several and none preselected', async () => {
    const loadTargets = vi.fn(() => Promise.resolve(PHOTOS));
    const h = await start(PHOTOS, {
      galleries: [GALLERY('land'), GALLERY('street')],
      preselected: [],
      loadTargets,
    });
    expect(h.frame()).toContain('Which galleries?');
    expect(h.frame()).toContain('All galleries');
    await press(h.stdin, KEYS.enter);
    await settle(60);
    expect(loadTargets).toHaveBeenCalledWith(['land']);
    expect(h.frame()).toMatch(/1 of 3/u);
    await press(h.stdin, 'g');
    expect(h.frame()).toContain('Which galleries?');
  });

  it('centres the gallery question on the screen', async () => {
    const h = await start(PHOTOS, {
      galleries: [GALLERY('land'), GALLERY('street')],
      preselected: [],
    });
    const lines = h.frame().split('\n');
    const top = lines.findIndex((l) => l.includes('╭'));
    expect(top).toBeGreaterThan(5);
    expect(lines[top]?.indexOf('╭')).toBeGreaterThan(20);
  });

  it('skips the gallery question with preselected galleries', async () => {
    const h = await start(PHOTOS, {
      galleries: [GALLERY('land'), GALLERY('street')],
    });
    expect(h.frame()).not.toContain('Which galleries?');
  });

  it('suggests a location added on one photo on the next, and forgets it after undo', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.tab, KEYS.tab); // Location of alpha
    await press(h.stdin, ...Array.from({ length: 16 }, () => KEYS.backspace));
    await type(h.stdin, 'Lübeck');
    await press(h.stdin, KEYS.escape, KEYS.down, KEYS.tab, KEYS.tab);
    await type(h.stdin, 'lü');
    expect(h.frame()).toContain('Lübeck (1)');
    await press(h.stdin, KEYS.escape);
    // First u drops beta's unsaved "lü", the second undoes alpha's Lübeck.
    await press(h.stdin, 'u', 'u', KEYS.down, KEYS.tab, KEYS.tab);
    await type(h.stdin, 'lü');
    expect(h.frame()).not.toContain('Lübeck');
  });

  it('shows "Saved <name>" after a save', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'Alpha');
    await press(h.stdin, KEYS.escape, KEYS.down);
    expect(h.frame()).toContain('Saved alpha.jpg');
  });

  it('writes an existing location in its existing spelling and says so', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.down, KEYS.tab, KEYS.tab);
    await type(h.stdin, 'hamburg, germany');
    await press(h.stdin, KEYS.escape, KEYS.escape, KEYS.down);
    expect(h.writes).toEqual([
      ['/p/beta.yaml', { location: 'Hamburg, Germany' }],
    ]);
    expect(h.frame()).toContain('existing spelling');
  });
  it('still reports changes made before switching galleries with g', async () => {
    const h = await start(PHOTOS, {
      galleries: [GALLERY('land'), GALLERY('street')],
      preselected: [],
    });
    await press(h.stdin, KEYS.enter, KEYS.tab);
    await type(h.stdin, 'Alpha');
    await press(h.stdin, KEYS.escape, 'g', KEYS.enter, 'q');
    await settle(60);
    expect(h.writes).toEqual([['/p/alpha.yaml', { title: 'Alpha' }]]);
    expect(h.onExit).toHaveBeenCalledWith({ changed: true, failed: [] });
  });

  it('reports a sidecar that could not be saved when quitting', async () => {
    const h = await start(PHOTOS, {
      write: () => Promise.reject(new Error('bad yaml')),
    });
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'Alpha');
    await press(h.stdin, KEYS.ctrlC);
    await settle(60);
    expect(h.onExit).toHaveBeenCalledWith({
      changed: false,
      failed: [{ filename: 'alpha.jpg', message: 'bad yaml' }],
    });
  });

  it('retries the unsaved edits of other photos when quitting', async () => {
    let calls = 0;
    const written: string[] = [];
    const h = await start(PHOTOS, {
      write: (path) => {
        calls++;
        if (calls === 1) return Promise.reject(new Error('busy'));
        written.push(path);
        return Promise.resolve();
      },
    });
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'Alpha');
    await press(h.stdin, KEYS.escape, KEYS.down, 'q');
    await settle(60);
    expect(written).toEqual(['/p/alpha.yaml']);
    expect(h.onExit).toHaveBeenCalledWith({ changed: true, failed: [] });
  });

  it('keeps a typed tag when leaving the tag field with Tab', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.down, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab);
    await type(h.stdin, 'Harbour');
    await press(h.stdin, KEYS.tab, KEYS.escape, KEYS.down);
    expect(h.writes).toEqual([['/p/beta.yaml', { tags: ['harbour'] }]]);
  });

  it('PgDn in a field saves, moves to the next photo and stays in that field', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.tab); // into Title
    await type(h.stdin, 'Alpha');
    await press(h.stdin, KEYS.pageDown);
    expect(h.writes).toEqual([['/p/alpha.yaml', { title: 'Alpha' }]]);
    expect(h.frame()).toMatch(/2 of 3/u);
    await type(h.stdin, 'Beta'); // still in Title, now of beta
    await press(h.stdin, KEYS.escape, KEYS.down);
    expect(h.writes.at(-1)).toEqual(['/p/beta.yaml', { title: 'Beta' }]);
  });

  it('PgUp in the tag field keeps a typed tag and stays in the tags', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.down, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab);
    await type(h.stdin, 'harbour');
    await press(h.stdin, KEYS.pageUp);
    expect(h.writes).toEqual([['/p/beta.yaml', { tags: ['harbour'] }]]);
    expect(h.frame()).toMatch(/1 of 3/u);
    await type(h.stdin, 'dock');
    await press(h.stdin, KEYS.ctrlC);
    await settle(60);
    expect(h.writes.at(-1)).toEqual([
      '/p/alpha.yaml',
      { tags: ['street', 'people', 'dock'] },
    ]);
  });

  it('PgDn in the license field moves on and stays in the license', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab);
    await press(h.stdin, KEYS.tab, KEYS.pageDown);
    expect(h.frame()).toMatch(/2 of 3/u);
    await press(h.stdin, KEYS.right, KEYS.escape, KEYS.down);
    expect(h.writes.at(-1)?.[0]).toBe('/p/beta.yaml');
    expect(h.writes.at(-1)?.[1]).toHaveProperty('license');
  });

  it('PgDn on the last photo stays there, in the field', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.down, KEYS.down, KEYS.tab, KEYS.pageDown);
    await type(h.stdin, '!');
    expect(h.frame()).toMatch(/3 of 3/u);
    expect(h.frame()).toContain('Done!');
  });

  it('PgDn in the photo list still jumps ten photos', async () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      target(`photo-${String(i).padStart(2, '0')}`),
    );
    const h = await start(many);
    await press(h.stdin, KEYS.pageDown);
    expect(h.frame()).toMatch(/11 of 12/u);
  });

  it('keeps a typed tag on Ctrl+C', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.down, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab);
    await type(h.stdin, 'harbour');
    await press(h.stdin, KEYS.ctrlC);
    await settle(60);
    expect(h.writes).toEqual([['/p/beta.yaml', { tags: ['harbour'] }]]);
  });

  it('removes a tag from the middle, saves it, and u brings it back', async () => {
    const h = await start(PHOTOS);
    await press(h.stdin, KEYS.tab, KEYS.tab, KEYS.tab, KEYS.tab); // Tags
    await press(h.stdin, KEYS.left);
    expect(h.frame()).toContain('← select tag');
    await press(h.stdin, KEYS.right);
    await press(h.stdin, KEYS.left, KEYS.left, KEYS.backspace);
    await press(h.stdin, KEYS.escape, KEYS.escape, KEYS.down);
    expect(h.writes).toEqual([['/p/alpha.yaml', { tags: ['people'] }]]);
    await press(h.stdin, 'u');
    expect(h.writes.at(-1)).toEqual([
      '/p/alpha.yaml',
      { tags: ['street', 'people'] },
    ]);
  });

  it('s sorts the list and stays on the same photo', async () => {
    const photos = [
      target('alpha', { date: new Date('2026-01-01') }),
      target('beta', { date: new Date('2026-03-01') }),
      target('gamma', { date: new Date('2026-02-01') }),
    ];
    const h = await start(photos);
    expect(h.frame()).toMatch(/1 of 3 · by file name/u);
    await press(h.stdin, 's'); // newest first: beta, gamma, alpha
    expect(h.frame()).toMatch(/3 of 3 · newest first/u);
    await press(h.stdin, KEYS.up, 's'); // oldest first, still on gamma
    expect(h.frame()).toMatch(/2 of 3 · oldest first/u);
  });

  it('n switches the list between titles and file names', async () => {
    const h = await start([
      target('alpha', { title: 'Untitled' }),
      target('beta', { title: 'Untitled' }),
      target('gamma', COMPLETE),
    ]);
    expect(h.frame()).toContain('Done');
    expect(h.frame()).not.toMatch(/│. beta\.jpg/u);
    await press(h.stdin, 'n');
    expect(h.frame()).toMatch(/│. alpha\.jpg/u);
    expect(h.frame()).toMatch(/│. beta\.jpg/u);
    expect(h.frame()).toMatch(/│. gamma\.jpg/u);
    expect(h.frame()).not.toMatch(/│. Untitled/u);
    await press(h.stdin, 'n');
    expect(h.frame()).toMatch(/│. Untitled/u);
    expect(h.frame()).not.toMatch(/│. beta\.jpg/u);
  });

  it('starts the info line under the preview with the file name', async () => {
    const h = await start([target('alpha', { title: 'Untitled' })]);
    expect(h.frame()).toContain('alpha.jpg · No EXIF data');
  });

  it('starts with the sort it is given', async () => {
    const h = await start(
      [target('alpha', { title: 'Zebra' }), target('beta', { title: 'Apple' })],
      { initialSort: 'title' },
    );
    expect(h.frame()).toMatch(/1 of 2 · by title/u);
    expect(h.frame()).toMatch(/▸?.*Apple[\s\S]*Zebra/u);
  });

  it('exits with the error when the galleries cannot be loaded', async () => {
    const r = renderSized(
      <SidecarApp
        galleries={[GALLERY('land')]}
        preselected={['land']}
        initialFilter="all"
        loadTargets={() => Promise.reject(new Error('EACCES: land'))}
        allTargets={[]}
        defaultLicense="all-rights-reserved"
        preview="none"
        cellRatio={2}
        write={() => Promise.resolve()}
        writeRaw={() => undefined}
        onExit={() => undefined}
      />,
      120,
      40,
    );
    await expect(r.instance.waitUntilExit()).rejects.toThrow('EACCES: land');
  });

  it('forgets a failed save once its edits are dropped', async () => {
    const h = await start(PHOTOS, {
      write: () => Promise.reject(new Error('read-only')),
    });
    await press(h.stdin, KEYS.tab);
    await type(h.stdin, 'Alpha');
    await press(h.stdin, KEYS.escape, KEYS.down); // save fails on leaving
    expect(h.frame()).toContain('Could not save alpha.jpg');
    await settle(60);
    await press(h.stdin, KEYS.up, 'u'); // drop the edits
    await press(h.stdin, 'q');
    await settle(60);
    expect(h.onExit).toHaveBeenCalledWith({ changed: false, failed: [] });
  });
});

describe('SidecarApp: unlisted galleries (obscura-qtes)', () => {
  const ENTRIES: GalleryEntry[] = [
    { slug: 'land', title: 'Land', listed: true },
    { slug: 'street', title: 'Street', listed: true },
  ];

  function fakeToggle(
    over: Partial<GalleryToggle> = {},
    fail?: Error,
  ): GalleryToggle & { calls: [string, boolean][] } {
    const calls: [string, boolean][] = [];
    let first = true;
    return {
      calls,
      blocked: undefined,
      setListed: (slug, listed) => {
        calls.push([slug, listed]);
        if (fail) return Promise.reject(fail);
        const made = first;
        first = false;
        return Promise.resolve({ backedUp: made, oldBackupsLeft: false });
      },
      ...over,
    };
  }

  const picker = (
    toggle: GalleryToggle,
    galleries: readonly GalleryEntry[] = ENTRIES,
  ): Promise<Harness> =>
    start(PHOTOS, { galleries, preselected: [], galleryToggle: toggle });

  const row = (frame: string, name: string): string =>
    frame.split('\n').find((l) => l.includes(name)) ?? '';

  it('unlists with h, says so with the backup, and lists again', async () => {
    const toggle = fakeToggle();
    const h = await picker(toggle);
    expect(h.frame()).toContain('h hide/show');
    await press(h.stdin, KEYS.down, 'h');
    await settle(60);
    expect(toggle.calls).toEqual([['street', false]]);
    // The status wraps within the box: compare its words, not its lines.
    const words = (frame: string): string =>
      frame
        .split('\n')
        .map((l) => l.replace(/^\s*│\s*|\s*│\s*$/gu, ''))
        .join(' ');
    expect(words(h.frame())).toContain(
      'Unlisted Street: no longer on the gallery overview.',
    );
    // The backup goes on a line of its own.
    const lines = h.frame().split('\n');
    const at = lines.findIndex((l) => l.includes('Unlisted Street'));
    expect(lines[at + 1]).toMatch(
      /│\s+Original galleries\.yaml backed up to site\/config\/\.backups\/\s+│/u,
    );
    expect(row(h.frame(), 'Street')).toContain('⊘');
    await press(h.stdin, 'h');
    await settle(60);
    expect(toggle.calls).toEqual([
      ['street', false],
      ['street', true],
    ]);
    expect(h.frame()).toContain('Listed Street again.');
    expect(h.frame()).not.toContain('backed up to');
    expect(row(h.frame(), 'Street')).not.toContain('⊘');
  });

  it('keeps every gallery on one line at 80 columns, without bars', async () => {
    const names = ['Polychrome Streets by day', 'United States of America'];
    const targets = names.flatMap((name) =>
      Array.from({ length: 120 }, (_, i) =>
        target(`p${String(i)}`, i < 12 ? { listed: false } : {}, name),
      ),
    );
    const props = {
      galleries: names.map((name) => ({
        slug: name,
        title: name,
        listed: true,
      })),
      preselected: [],
    };
    const narrow = await start(targets, props, [80, 24]);
    const frame = narrow.frame();
    expect(frame).not.toMatch(/[█░]/u);
    expect(row(frame, 'United States')).toMatch(
      /120 photos +120 incomplete · 12 hidden/u,
    );
    expect(row(frame, 'All galleries')).toMatch(/· 24 hidden/u);
    narrow.instance.unmount();
    const wide = await start(targets, props, [120, 40]);
    expect(row(wide.frame(), 'United States')).toMatch(/░/u);
  });

  it('writes the opposite of what it shows', async () => {
    const toggle = fakeToggle();
    const h = await picker(toggle, [
      { slug: 'land', title: 'Land', listed: true },
      { slug: 'street', title: 'Street', listed: false },
    ]);
    await press(h.stdin, KEYS.down, 'h');
    await settle(60);
    expect(toggle.calls).toEqual([['street', true]]);
  });

  it('reports a failed write and keeps the marker', async () => {
    const toggle = fakeToggle({}, new Error('disk full'));
    const h = await picker(toggle);
    await press(h.stdin, KEYS.down, 'h');
    await settle(60);
    const lines = h.frame().split('\n');
    const at = lines.findIndex((l) =>
      l.includes('Could not change galleries.yaml:'),
    );
    expect(lines[at + 1]).toContain('disk full');
    expect(row(h.frame(), 'Street')).not.toContain('⊘');
  });

  it('explains why h is off and writes nothing', async () => {
    const toggle = fakeToggle({ blocked: 'Changing galleries.yaml is off.' });
    const h = await picker(toggle);
    expect(h.frame()).not.toContain('hide/show');
    await press(h.stdin, 'h');
    expect(h.frame()).toContain('Changing galleries.yaml is off.');
    expect(toggle.calls).toEqual([]);
  });

  it('asks for one gallery on "All galleries"', async () => {
    const toggle = fakeToggle();
    const h = await picker(toggle);
    await press(h.stdin, KEYS.down, KEYS.down, 'h');
    expect(h.frame()).toContain('Choose one gallery to hide or show it.');
    expect(toggle.calls).toEqual([]);
  });

  it('keeps the state when coming back with g', async () => {
    const h = await picker(fakeToggle());
    await press(h.stdin, KEYS.down, 'h');
    await settle(60);
    await press(h.stdin, KEYS.up, KEYS.enter);
    await settle(60);
    await press(h.stdin, 'g');
    expect(row(h.frame(), 'Street')).toContain('⊘');
  });

  it('reports net gallery changes when it exits', async () => {
    const h = await picker(fakeToggle());
    await press(h.stdin, KEYS.down, 'h');
    await settle(60);
    await press(h.stdin, 'q');
    await settle(60);
    expect(h.onExit).toHaveBeenCalledWith({
      changed: false,
      failed: [],
      galleries: [{ title: 'Street', listed: false }],
    });
  });

  const GALLERY_WARNING: Message = {
    kind: 'warning',
    text: 'site/config/galleries.yaml: listed "x" in gallery "street" counts as true.',
    details: ['Write listed: true or listed: false, without quotes.'],
  };
  const SITE_WARNING: Message = {
    kind: 'warning',
    text: 'site/config/site.yaml: allow_config_edits "no" counts as false.',
    details: ['Configuration changes are off. Write true to allow them.'],
  };

  /** The lines after the frame's last line (╰…╯ or the key bar). */
  function below(frame: string): string[] {
    const lines = frame.split('\n');
    const at = lines.findIndex((l) => l.startsWith('⚠ '));
    return at < 0 ? [] : lines.slice(at - 1);
  }

  it('shows start-up warnings below the gallery question, like the build', async () => {
    const h = await start(PHOTOS, {
      galleries: ENTRIES,
      preselected: [],
      galleryToggle: fakeToggle(),
      startupWarnings: [GALLERY_WARNING, SITE_WARNING],
    });
    const frame = h.frame();
    expect(frame.split('\n').length).toBeLessThanOrEqual(40);
    expect(below(frame).map((l) => l.trimEnd())).toEqual([
      '',
      '⚠ site/config/galleries.yaml: listed "x" in gallery "street" counts as true.',
      '  Write listed: true or listed: false, without quotes.',
      '⚠ site/config/site.yaml: allow_config_edits "no" counts as false.',
      '  Configuration changes are off. Write true to allow them.',
    ]);
    expect(row(frame, 'Street')).toContain('Street');
  });

  it('keeps the warnings while you move through the galleries', async () => {
    const h = await start(PHOTOS, {
      galleries: ENTRIES,
      preselected: [],
      galleryToggle: fakeToggle(),
      startupWarnings: [GALLERY_WARNING],
    });
    await press(h.stdin, KEYS.down);
    expect(h.frame()).toContain('⚠ site/config/galleries.yaml');
  });

  it('shows start-up warnings below the edit screen', async () => {
    const h = await start(PHOTOS, { startupWarnings: [SITE_WARNING] });
    const frame = h.frame();
    expect(frame).toMatch(/1 of 3/u);
    expect(frame.split('\n').length).toBeLessThanOrEqual(40);
    expect(
      below(frame)
        .slice(1)
        .map((l) => l.trimEnd()),
    ).toEqual([
      '⚠ site/config/site.yaml: allow_config_edits "no" counts as false.',
      '  Configuration changes are off. Write true to allow them.',
    ]);
  });

  it('counts the warnings in the status line when there is no room below', async () => {
    const h = await start(
      PHOTOS,
      { startupWarnings: [GALLERY_WARNING, SITE_WARNING] },
      [80, 24],
    );
    const frame = h.frame();
    expect(frame.split('\n').length).toBeLessThanOrEqual(24);
    expect(frame).not.toContain('⚠ site/config');
    // The right-hand column only: the photo list takes the first 30.
    const right = frame
      .split('\n')
      .map((l) => l.slice(31).trim())
      .join(' ');
    expect(right).toContain(
      '⚠ 2 warnings: enlarge the window to see them, or run npm run validate.',
    );
  });

  it('shows what fits and counts the rest', async () => {
    const h = await start(
      PHOTOS,
      { startupWarnings: [GALLERY_WARNING, SITE_WARNING] },
      [80, 28],
    );
    const frame = h.frame();
    expect(frame.split('\n').length).toBeLessThanOrEqual(28);
    expect(
      below(frame)
        .slice(1)
        .map((l) => l.trimEnd()),
    ).toEqual([
      '⚠ site/config/galleries.yaml: listed "x" in gallery "street" counts as true.',
      '  Write listed: true or listed: false, without quotes.',
      '… 1 more warning: enlarge the window, or run npm run validate.',
    ]);
  });

  it('waits for a running toggle before it exits (review finding)', async () => {
    const calls: [string, boolean][] = [];
    const slow: GalleryToggle = {
      blocked: undefined,
      setListed: (slug, listed) => {
        calls.push([slug, listed]);
        return new Promise((done) =>
          setTimeout(() => {
            done({ backedUp: true, oldBackupsLeft: false });
          }, 150),
        );
      },
    };
    const h = await picker(slow);
    h.stdin.write(KEYS.down);
    await settle(10);
    h.stdin.write('h');
    h.stdin.write('q');
    await settle(400);
    expect(calls).toEqual([['street', false]]);
    expect(h.onExit).toHaveBeenCalledWith({
      changed: false,
      failed: [],
      galleries: [{ title: 'Street', listed: false }],
    });
  });

  it('reports no gallery change after toggling twice', async () => {
    const h = await picker(fakeToggle());
    await press(h.stdin, KEYS.down, 'h');
    await settle(60);
    await press(h.stdin, 'h');
    await settle(60);
    await press(h.stdin, 'q');
    await settle(60);
    expect(h.onExit).toHaveBeenCalledWith({
      changed: false,
      failed: [],
      galleries: [],
    });
  });
});
