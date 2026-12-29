import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { resolve, join } from 'node:path';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { loadGalleries } from '../src/gallery.js';
import { UnreadableSidecarsError } from '../src/metadata.js';
import type { GalleryEntry } from '../src/types.js';

let photosDir: string;

async function addPhoto(
  gallery: string,
  file: string,
  sidecar?: string,
): Promise<void> {
  const dir = resolve(photosDir, gallery);
  await mkdir(dir, { recursive: true });
  const jpeg = await sharp({
    create: { width: 8, height: 8, channels: 3, background: '#888888' },
  })
    .jpeg()
    .toBuffer();
  await writeFile(resolve(dir, file), jpeg);
  if (sidecar !== undefined) {
    const base = file.slice(0, file.lastIndexOf('.'));
    await writeFile(resolve(dir, `${base}.yaml`), sidecar);
  }
}

beforeAll(async () => {
  photosDir = await mkdtemp(join(tmpdir(), 'obscura-gallery-'));
  await addPhoto('street', 'old.jpg', 'title: Old\ndate: 2020-05-01\n');
  await addPhoto('street', 'new.jpg', 'title: New\ndate: 2024-05-01\n');
  await addPhoto(
    'street',
    'licensed.JPG',
    'title: Licensed\ndate: 2022-05-01\nlicense: CC0-1.0\n',
  );
  await writeFile(resolve(photosDir, 'street', 'notes.md'), '# notes');
  await addPhoto('travel', 'beach.png', 'title: Beach\n');
  await addPhoto('not-configured', 'secret.jpg', 'title: Secret\n');
  // No EXIF in either file; one sidecar fills date, camera and lens
  await addPhoto(
    'gear',
    'filled.jpg',
    'title: Filled\ndate: 2024-05-01\ncamera: Test Cam\nlens: Test Lens\n',
  );
  await addPhoto(
    'gear',
    'no-lens.jpg',
    'title: No Lens\ndate: 2024-05-01\ncamera: Test Cam\nlens: ""\n',
  );
});

afterAll(async () => {
  await rm(photosDir, { recursive: true, force: true });
});

// listed: false in a sidecar (obscura-cgf1)
describe('hidden photos', () => {
  const HIDDEN_ENTRIES: readonly GalleryEntry[] = [
    { slug: 'mixed', title: 'Mixed', listed: true },
  ];

  beforeAll(async () => {
    await addPhoto('mixed', 'a.jpg', 'title: A\ndate: 2024-05-03\n');
    await addPhoto(
      'mixed',
      'b.jpg',
      'title: B\ndate: 2024-05-02\nlisted: false\n',
    );
    await addPhoto('mixed', 'd.jpg', 'title: D\ndate: 2024-04-30\nlisted:\n');
    await addPhoto(
      'mixed',
      'c.jpg',
      'title: C\ndate: 2024-05-01\nlisted: "false"\n',
    );
  });

  it('keeps hidden photos apart from the ones the gallery shows', async () => {
    const { galleries } = await loadGalleries(photosDir, HIDDEN_ENTRIES);
    const mixed = galleries[0];
    expect(mixed?.photos.map((p) => p.slug)).toEqual([
      'mixed/a',
      'mixed/c',
      'mixed/d',
    ]);
    expect(mixed?.hiddenPhotos?.map((p) => p.slug)).toEqual(['mixed/b']);
  });

  it('still finds a hidden photo by its slug', async () => {
    const { slugIndex } = await loadGalleries(photosDir, HIDDEN_ENTRIES);
    expect(slugIndex.resolve('mixed/b')).toBe('mixed/b');
  });

  it('names the sidecar whose listed it cannot read', async () => {
    const { listedWarnings } = await loadGalleries(photosDir, HIDDEN_ENTRIES);
    expect(listedWarnings.map((w) => w.path).sort()).toEqual([
      resolve(photosDir, 'mixed', 'c.yaml'),
      resolve(photosDir, 'mixed', 'd.yaml'),
    ]);
  });
});

// ADR-023: reported, not dropped
describe('values a sidecar cannot be read for', () => {
  it('are reported with their file, and the photo goes without them', async () => {
    await addPhoto('odd', 'a.jpg', 'title: A\ntags: street, berlin\n');
    await addPhoto('odd', 'b.jpg', 'title: B\nfocal_length: wide\n');
    await addPhoto('odd', 'c.jpg', 'title: 007\ntags: [1.10]\n');
    const { galleries, valueWarnings } = await loadGalleries(photosDir, [
      { slug: 'odd', title: 'Odd', listed: true },
    ]);
    expect(valueWarnings).toEqual([
      {
        path: resolve(photosDir, 'odd', 'a.yaml'),
        value: { field: 'tags', value: 'street, berlin' },
      },
      {
        path: resolve(photosDir, 'odd', 'b.yaml'),
        value: { field: 'focal_length', value: 'wide' },
      },
    ]);
    const photos = galleries[0]?.photos ?? [];
    expect(photos.map((p) => p.metadata.tags)).toEqual([[], [], ['1.10']]);
    expect(photos[1]?.metadata.focal_length).toBeUndefined();
  });
});

// A broken sidecar used to count as a missing one (obscura-fqlw)
describe('unreadable sidecars', () => {
  const load = (slug: string): ReturnType<typeof loadGalleries> =>
    loadGalleries(photosDir, [{ slug, title: slug, listed: true }]);

  async function detailsOf(slug: string): Promise<readonly string[]> {
    const error: unknown = await load(slug).catch((e: unknown) => e);
    if (!(error instanceof UnreadableSidecarsError)) {
      throw new Error('expected an UnreadableSidecarsError');
    }
    return error.details;
  }

  it('names every broken sidecar with line and reason, in one error', async () => {
    await addPhoto('broken', 'a.jpg', 'title: Berlin: Mitte\nlisted: false\n');
    await addPhoto('broken', 'b.jpg', 'title: Fine\n');
    await addPhoto('broken', 'c.jpg', 'title: C\ntitle: D\n');
    expect(await detailsOf('broken')).toEqual([
      'site/content/photos/broken/a.yaml, line 1: Nested mappings are not allowed in compact mappings',
      'site/content/photos/broken/c.yaml, line 2: Map keys must be unique',
    ]);
    await expect(load('broken')).rejects.toThrow("2 sidecars can't be read.");
  });

  it('reports a YAML error that has no line', async () => {
    await addPhoto('alias', 'a.jpg', 'title: *x\n');
    expect(await detailsOf('alias')).toEqual([
      'site/content/photos/alias/a.yaml: Unresolved alias (the anchor must be set before the alias): x',
    ]);
    await expect(load('alias')).rejects.toThrow("1 sidecar can't be read.");
  });

  it('reports a sidecar that holds no fields', async () => {
    await addPhoto('shapeless', 'list.jpg', '- title\n');
    await addPhoto('shapeless', 'text.jpg', 'Just a caption\n');
    expect(await detailsOf('shapeless')).toEqual([
      'site/content/photos/shapeless/list.yaml: No fields found, expected lines like "title: …"',
      'site/content/photos/shapeless/text.yaml: No fields found, expected lines like "title: …"',
    ]);
  });

  it('reports a sidecar that cannot be opened', async () => {
    await addPhoto('folder', 'a.jpg');
    // A folder instead of a file: fails for every user, unlike chmod 000
    await mkdir(resolve(photosDir, 'folder', 'a.yaml'));
    const details = await detailsOf('folder');
    expect(details).toHaveLength(1);
    expect(details[0]).toMatch(
      /^site\/content\/photos\/folder\/a\.yaml: EISDIR/u,
    );
  });

  it('accepts a missing, an empty and a comment-only sidecar', async () => {
    await addPhoto('silent', 'missing.jpg');
    await addPhoto('silent', 'empty.jpg', '');
    await addPhoto('silent', 'comment.jpg', '# later\n');
    const { galleries } = await load('silent');
    expect(galleries[0]?.photos).toHaveLength(3);
  });
});

const ENTRIES: readonly GalleryEntry[] = [
  {
    slug: 'street',
    title: 'Street',
    description: 'City life',
    listed: true,
    layout: 'grid',
  },
  { slug: 'travel', title: 'Travel', listed: false },
  { slug: 'empty', title: 'Not on disk', listed: true },
];

describe('loadGalleries', () => {
  it('returns one gallery per config entry, in config order', async () => {
    const { galleries } = await loadGalleries(photosDir, ENTRIES);
    expect(galleries.map((g) => g.slug)).toEqual(['street', 'travel', 'empty']);
  });

  it('carries over title, listed, layout, and description from the config', async () => {
    const { galleries } = await loadGalleries(photosDir, ENTRIES);
    expect(galleries[0]).toMatchObject({
      title: 'Street',
      description: 'City life',
      listed: true,
      layout: 'grid',
    });
    expect(galleries[1]!.listed).toBe(false);
    expect(galleries[1]).not.toHaveProperty('description');
  });

  it('loads only photo files, in any letter case', async () => {
    const { galleries } = await loadGalleries(photosDir, ENTRIES);
    expect(galleries[0]!.photos.map((p) => p.slug).sort()).toEqual([
      'street/licensed',
      'street/new',
      'street/old',
    ]);
    expect(galleries[1]!.photos.map((p) => p.slug)).toEqual(['travel/beach']);
  });

  it('ignores photo folders that are not in the config', async () => {
    const { galleries, slugIndex } = await loadGalleries(photosDir, ENTRIES);
    const allSlugs = galleries.flatMap((g) => g.photos.map((p) => p.slug));
    expect(allSlugs).not.toContain('not-configured/secret');
    expect(() => slugIndex.resolve('secret')).toThrow('Photo not found');
  });

  it('treats a configured gallery without a folder as empty', async () => {
    const { galleries } = await loadGalleries(photosDir, ENTRIES);
    expect(galleries[2]!.photos).toEqual([]);
  });

  it('sorts photos newest first by their sidecar date', async () => {
    const { galleries } = await loadGalleries(photosDir, ENTRIES);
    expect(galleries[0]!.photos.map((p) => p.metadata.title)).toEqual([
      'New',
      'Licensed',
      'Old',
    ]);
  });

  it('merges sidecars with the site-wide license and photographer defaults', async () => {
    const { galleries } = await loadGalleries(
      photosDir,
      ENTRIES,
      'CC-BY-4.0',
      'Site Owner',
    );
    const byTitle = new Map(
      galleries[0]!.photos.map((p) => [p.metadata.title, p.metadata]),
    );
    expect(byTitle.get('New')).toMatchObject({
      license: 'CC-BY-4.0',
      photographer: 'Site Owner',
    });
    expect(byTitle.get('Licensed')!.license).toBe('CC0-1.0');
  });

  it('registers every photo in the slug index for shortcodes', async () => {
    const { slugIndex } = await loadGalleries(photosDir, ENTRIES);
    expect(slugIndex.resolve('street/new')).toBe('street/new');
    expect(slugIndex.resolve('beach')).toBe('travel/beach');
  });

  it('collects an EXIF warning for each photo without EXIF, without failing', async () => {
    const { warnings } = await loadGalleries(photosDir, ENTRIES);
    expect(warnings).toHaveLength(4);
    expect(warnings.every((w) => w.issues.includes('no EXIF data'))).toBe(true);
  });
});

// Camera and date in the file's EXIF, but no lens, like a fixed-lens
// camera that writes no LensModel (the example site's sample-02)
async function addNoLensPhoto(file: string, sidecar: string): Promise<void> {
  const dir = resolve(photosDir, 'fixed-lens');
  await mkdir(dir, { recursive: true });
  await sharp({
    create: { width: 8, height: 8, channels: 3, background: '#888888' },
  })
    .withExif({
      IFD0: { Make: 'RICOH', Model: 'GR III' },
      IFD2: { DateTimeOriginal: '2021:04:17 12:00:00' },
    })
    .jpeg()
    .toFile(resolve(dir, file));
  const base = file.slice(0, file.lastIndexOf('.'));
  await writeFile(resolve(dir, `${base}.yaml`), sidecar);
}

describe('EXIF warnings after the sidecar merge', () => {
  const GEAR: readonly GalleryEntry[] = [
    { slug: 'gear', title: 'Gear', listed: true },
  ];

  it('leaves out a photo whose sidecar fills date, camera and lens', async () => {
    const { warnings } = await loadGalleries(photosDir, GEAR);
    const paths = warnings.map((w) => w.filePath);
    expect(paths).not.toContain(resolve(photosDir, 'gear', 'filled.jpg'));
  });

  it('still warns when a field is missing in file and sidecar', async () => {
    const { warnings } = await loadGalleries(photosDir, GEAR);
    expect(warnings).toEqual([
      {
        filePath: resolve(photosDir, 'gear', 'no-lens.jpg'),
        issues: ['no EXIF data'],
      },
    ]);
  });
});

describe('EXIF warnings for a file without a lens entry', () => {
  const FIXED: readonly GalleryEntry[] = [
    { slug: 'fixed-lens', title: 'Fixed lens', listed: true },
  ];

  beforeAll(async () => {
    await addNoLensPhoto('with-lens.jpg', 'title: With\nlens: GR LENS\n');
    await addNoLensPhoto('without-lens.jpg', 'title: Without\n');
  });

  it('drops the warning once the sidecar has the lens', async () => {
    const { warnings } = await loadGalleries(photosDir, FIXED);
    expect(warnings).toEqual([
      {
        filePath: resolve(photosDir, 'fixed-lens', 'without-lens.jpg'),
        issues: ['no lens info'],
      },
    ]);
  });
});
