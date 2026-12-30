import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SidecarEditTarget, SidecarEdits } from '../src/sidecar-edit.js';
import type { GalleryToggle } from '../src/config-edit.js';
import type { GalleryEntry } from '../src/types.js';

// npm run sidecar -- --plain, played through from start to finish: every
// @clack/prompts question takes the next scripted answer (obscura-yofz).

const CANCEL = Symbol('cancel');

interface Asked {
  readonly kind: string;
  readonly message: string;
}

const script: unknown[] = [];
const asked: Asked[] = [];
const said: string[] = [];

function answer(kind: string, opts: { message: string }): unknown {
  asked.push({ kind, message: opts.message });
  if (script.length === 0) {
    throw new Error(`Unscripted question: ${kind} "${opts.message}"`);
  }
  return script.shift();
}

vi.mock('@clack/prompts', () => {
  const say =
    (kind: string) =>
    (text: string): void => {
      said.push(`${kind}: ${text}`);
    };
  return {
    intro: say('intro'),
    outro: say('outro'),
    cancel: say('cancel'),
    isCancel: (value: unknown): boolean => value === CANCEL,
    select: (opts: { message: string }) =>
      Promise.resolve(answer('select', opts)),
    text: (opts: { message: string }) => Promise.resolve(answer('text', opts)),
    autocomplete: (opts: { message: string }) =>
      Promise.resolve(answer('autocomplete', opts)),
    autocompleteMultiselect: (opts: { message: string }) =>
      Promise.resolve(answer('autocompleteMultiselect', opts)),
    log: {
      step: say('step'),
      info: say('info'),
      success: say('success'),
      warn: say('warn'),
      error: say('error'),
    },
  };
});

const { runPlainEditor } = await import('../src/sidecar-plain.js');

const photo = (
  gallerySlug: string,
  name: string,
  tags: readonly string[] = [],
): SidecarEditTarget => ({
  photoPath: `/p/${gallerySlug}/${name}.jpg`,
  sidecarPath: `/p/${gallerySlug}/${name}.yaml`,
  gallerySlug,
  filename: `${name}.jpg`,
  currentValues: { title: '', location: '', caption: '', tags },
});

const LAND = [photo('land', 'alpha', ['street']), photo('land', 'beta')];
const SEA = [photo('sea', 'gamma', ['Night'])];
const ODD: SidecarEditTarget = {
  ...photo('odd', 'delta', ['street']),
  currentValues: {
    title: '',
    location: '',
    caption: '',
    tags: ['street'],
    unreadable: [{ field: 'tags', value: 'Berlin: Mitte' }],
  },
};
const RAW: SidecarEditTarget = {
  ...photo('raw', 'eps'),
  currentValues: {
    title: 'Eps\n', // as `title: |` reads
    location: '',
    caption: 'one\ntwo\n',
    tags: ['Berlin', 'Paris, Texas', '0x1F'],
  },
};
const GALLERIES = [
  { slug: 'land', title: 'Land', listed: true },
  { slug: 'sea', title: 'Sea', listed: true },
  { slug: 'odd', title: 'Odd', listed: true },
  { slug: 'raw', title: 'Raw', listed: true },
] as GalleryEntry[];

function run(
  write: (path: string, edits: SidecarEdits) => Promise<void>,
  galleryToggle?: GalleryToggle,
): ReturnType<typeof runPlainEditor> {
  return runPlainEditor({
    galleries: GALLERIES,
    initialFilter: 'all',
    loadTargets: (slugs) =>
      Promise.resolve(
        [...LAND, ...SEA, ODD, RAW].filter((t) =>
          slugs.includes(t.gallerySlug),
        ),
      ),
    allTargets: [...LAND, ...SEA],
    defaultLicense: 'all-rights-reserved',
    preview: 'none',
    write,
    ...(galleryToggle ? { galleryToggle } : {}),
  });
}

beforeEach(() => {
  script.length = 0;
  asked.length = 0;
  said.length = 0;
});

describe('plain sidecar editor session', () => {
  it('edits a title, moves on, edits tags and saves both', async () => {
    const writes: [string, SidecarEdits][] = [];
    script.push(
      'land', // Which gallery?
      'all', // Which photos?
      'title',
      'Harbour at dawn',
      'next',
      'tags',
      ['street'], // picked from the existing tags
      'night, Berlin', // new tags; "night" is spelled "Night" elsewhere
      'quit',
    );

    const result = await run((path, edits) => {
      writes.push([path, edits]);
      return Promise.resolve();
    });

    expect(writes).toEqual([
      ['/p/land/alpha.yaml', { title: 'Harbour at dawn' }],
      ['/p/land/beta.yaml', { tags: ['street', 'night', 'berlin'] }],
    ]);
    expect(result).toEqual({ changed: true, failed: [] });
    expect(script).toEqual([]);
    expect(said).toContain('step: Photo 2 of 2 — beta.jpg');
    expect(said).toContain('success: Saved beta.jpg');
    expect(said.at(-1)).toBe('outro: Done. Your changes are saved.');
  });

  it('does not ask for tags it cannot read', async () => {
    const writes: [string, SidecarEdits][] = [];
    script.push('odd', 'all', 'tags', 'title', 'Harbour', 'quit');
    await run((path, edits) => {
      writes.push([path, edits]);
      return Promise.resolve();
    });
    expect(said).toContain(
      "warn: Can't change tags here: fix it in delta.yaml",
    );
    expect(writes).toEqual([['/p/odd/delta.yaml', { title: 'Harbour' }]]);
  });

  it('keeps the tags of the photo exactly as they are', async () => {
    const writes: [string, SidecarEdits][] = [];
    const write = (path: string, edits: SidecarEdits): Promise<void> => {
      writes.push([path, edits]);
      return Promise.resolve();
    };
    // Untouched: nothing to save. Then one removed, one added.
    script.push('raw', 'all', 'tags', ['Berlin', 'Paris, Texas', '0x1F'], '');
    script.push('tags', ['Paris, Texas', '0x1F'], 'New One', 'quit');
    await run(write);
    expect(writes).toEqual([
      ['/p/raw/eps.yaml', { tags: ['Paris, Texas', '0x1F', 'new one'] }],
    ]);
  });

  it('leaves a text over several lines to the other editor', async () => {
    const writes: [string, SidecarEdits][] = [];
    script.push('raw', 'all', 'caption', 'quit');
    await run((path, edits) => {
      writes.push([path, edits]);
      return Promise.resolve();
    });
    expect(writes).toEqual([]);
    expect(said).toContain(
      "warn: Can't edit caption here, it has several lines: use the full-screen editor or edit eps.yaml",
    );
  });

  it('writes nothing when a text is confirmed without a change', async () => {
    const writes: [string, SidecarEdits][] = [];
    script.push('raw', 'all', 'title', 'Eps', 'quit');
    await run((path, edits) => {
      writes.push([path, edits]);
      return Promise.resolve();
    });
    expect(writes).toEqual([]);
  });

  it('edits the photographer (obscura-umji)', async () => {
    const writes: [string, SidecarEdits][] = [];
    script.push('sea', 'all', 'photographer', 'Kim Lee', 'quit');
    await run((path, edits) => {
      writes.push([path, edits]);
      return Promise.resolve();
    });
    expect(asked).toContainEqual({
      kind: 'autocomplete',
      message: 'Photographer (type to search; first entry uses what you typed)',
    });
    expect(writes).toEqual([
      ['/p/sea/gamma.yaml', { photographer: 'Kim Lee' }],
    ]);
  });

  it('hides a photo at once, without another question', async () => {
    const writes: [string, SidecarEdits][] = [];
    script.push('sea', 'all', 'listed', 'quit');

    const result = await run((path, edits) => {
      writes.push([path, edits]);
      return Promise.resolve();
    });

    expect(writes).toEqual([['/p/sea/gamma.yaml', { listed: false }]]);
    expect(said).toContain('success: Saved gamma.jpg');
    expect(result).toEqual({ changed: true, failed: [] });
  });

  it('reports nothing changed when the only edit is undone', async () => {
    const writes: [string, SidecarEdits][] = [];
    script.push('sea', 'all', 'title', 'Ferry', 'undo', 'quit');

    const result = await run((path, edits) => {
      writes.push([path, edits]);
      return Promise.resolve();
    });

    expect(writes.map(([path]) => path)).toEqual([
      '/p/sea/gamma.yaml',
      '/p/sea/gamma.yaml',
    ]);
    expect(writes[1]?.[1]).toMatchObject({ title: '' });
    expect(said).toContain('warn: Undid the change to gamma.jpg');
    expect(result).toEqual({ changed: false, failed: [] });
    expect(said.at(-1)).toBe('outro: Done. Nothing changed.');
  });

  it('keeps going when a sidecar cannot be written and reports it at the end', async () => {
    script.push('sea', 'all', 'caption', 'Late boat', 'quit');

    const result = await run(() => Promise.reject(new Error('read-only')));

    expect(said).toContain('error: Could not save gamma.jpg: read-only');
    expect(result.failed).toEqual([
      { filename: 'gamma.jpg', message: 'read-only' },
    ]);
  });

  it('stops without loading anything when the gallery question is cancelled', async () => {
    const loaded: string[][] = [];
    script.push(CANCEL);

    const result = await runPlainEditor({
      galleries: GALLERIES,
      initialFilter: 'all',
      loadTargets: (slugs) => {
        loaded.push([...slugs]);
        return Promise.resolve([]);
      },
      allTargets: [...LAND, ...SEA],
      defaultLicense: 'all-rights-reserved',
      preview: 'none',
      write: () => Promise.resolve(),
    });

    expect(result).toEqual({ changed: false, failed: [] });
    expect(loaded).toEqual([]);
    expect(asked).toEqual([{ kind: 'select', message: 'Which gallery?' }]);
    expect(said.at(-1)).toBe('cancel: Cancelled.');
  });
});

describe('plain sidecar editor: hiding and showing galleries', () => {
  const noWrites = (): Promise<void> => Promise.reject(new Error('unexpected'));
  const toggle = (blocked?: string): GalleryToggle & { calls: unknown[] } => {
    const calls: unknown[] = [];
    return {
      calls,
      blocked,
      setListed: (slug, listed) => {
        calls.push([slug, listed]);
        return Promise.resolve({ backedUp: false, oldBackupsLeft: false });
      },
    };
  };

  it('says changes are saved when only a gallery changed', async () => {
    const t = toggle();
    script.push('#toggle', 'sea', 'land', 'all', 'quit');

    const result = await run(noWrites, t);

    expect(t.calls).toEqual([['sea', false]]);
    expect(result).toEqual({
      changed: false,
      failed: [],
      galleries: [{ title: 'Sea', listed: false }],
    });
    expect(said.at(-1)).toBe('outro: Done. Your changes are saved.');
  });

  it('says nothing changed after hiding a gallery and showing it again', async () => {
    script.push('#toggle', 'sea', '#toggle', 'sea', 'land', 'all', 'quit');

    const result = await run(noWrites, toggle());

    expect(result.galleries).toEqual([]);
    expect(said.at(-1)).toBe('outro: Done. Nothing changed.');
  });

  it('explains a toggle that is not available and asks again', async () => {
    const t = toggle('galleries.yaml has no galleries list to change.');
    script.push('#toggle', CANCEL);

    await run(noWrites, t);

    expect(said).toContain(
      'warn: galleries.yaml has no galleries list to change.',
    );
    expect(asked.map((q) => q.message)).toEqual([
      'Which gallery?',
      'Which gallery?',
    ]);
    expect(t.calls).toEqual([]);
  });
});
