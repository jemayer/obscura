import { useState } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Message } from '../src/messages.js';
import { warningLines } from '../src/tui/warnings-block.js';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Box } from 'ink';
import { render } from 'ink-testing-library';
import { PhotoList, listWidth } from '../src/tui/photo-list.js';
import { ListedField } from '../src/tui/listed-field.js';
import {
  GalleryPicker,
  statusLines,
  wrapWords,
} from '../src/tui/gallery-picker.js';
import { KNOWN_LICENSE_TYPES, type GalleryEntry } from '../src/types.js';
import { Preview } from '../src/tui/preview.js';
import { TextField } from '../src/tui/text-field.js';
import { TagField } from '../src/tui/tag-field.js';
import { LicenseField } from '../src/tui/license-field.js';
import { KeyBar, keyBarLines } from '../src/tui/key-bar.js';
import { buildPool } from '../src/suggestions.js';
import { slugifyLocation, slugifyTag } from '../src/slugs.js';
import type { SidecarEditTarget } from '../src/sidecar-edit.js';
import { KEYS, press, settle, type } from './helpers/tui-keys.js';

function target(name: string, gallery: string, title = ''): SidecarEditTarget {
  return {
    photoPath: `/p/${name}.jpg`,
    sidecarPath: `/p/${name}.yaml`,
    gallerySlug: gallery,
    filename: `${name}.jpg`,
    currentValues: { title, location: '', caption: '', tags: [] },
  };
}

const LOCATIONS = buildPool(
  ['Hamburg, Germany', 'Hamburg, Germany', 'Berlin, Germany'],
  slugifyLocation,
);
const TAGS = buildPool(['street', 'street-photography', 'people'], slugifyTag);

describe('PhotoList', () => {
  it('marks complete, missing and unsaved photos and prefers titles', () => {
    const { lastFrame } = render(
      <PhotoList
        targets={[
          target('dune', 'land', 'Dune Morning'),
          target('salt', 'land'),
          target('ridge', 'land'),
        ]}
        selected={2}
        marks={['complete', 'missing', 'pending']}
        height={10}
        filterLabel="all photos"
        focused
      />,
    );
    const out = lastFrame() ?? '';
    expect(out).toMatch(/✓ Dune Morning/u);
    expect(out).toMatch(/· salt\.jpg/u);
    expect(out).toMatch(/ridge\.jpg.*●/u);
    expect(out).toContain('all photos');
  });

  it('cuts long titles off inside the box', () => {
    const long = 'Obscura Local Development with a very long title';
    const { lastFrame } = render(
      <PhotoList
        targets={[
          target('a', 'land', long),
          target('b', 'land', long),
          target('c', 'land', long),
        ]}
        selected={0}
        marks={['missing', 'pending', 'complete']}
        height={5}
        filterLabel="all photos"
        focused
        width={30}
      />,
    );
    const lines = (lastFrame() ?? '').split('\n');
    for (const line of lines) expect(Array.from(line)).toHaveLength(30);
    for (const line of lines.slice(1, 4)) {
      expect(line).toMatch(/^│. Obscura.*….*│$/u);
    }
    expect(lines[2]).toMatch(/●│$/u);
  });

  it('shows file names instead of titles when asked', () => {
    const { lastFrame } = render(
      <PhotoList
        targets={[
          target('dune', 'land', 'Dune Morning'),
          target('salt', 'land', 'Untitled'),
        ]}
        selected={0}
        marks={['complete', 'missing']}
        height={10}
        filterLabel="all photos"
        focused
        showFilenames
      />,
    );
    const out = lastFrame() ?? '';
    expect(out).toMatch(/✓ dune\.jpg/u);
    expect(out).toMatch(/· salt\.jpg/u);
    expect(out).not.toContain('Dune Morning');
    expect(out).not.toContain('Untitled');
  });

  it('shortens long file names in the middle, keeping the number', () => {
    const { lastFrame } = render(
      <PhotoList
        targets={[
          target('coma-photography-poly-00006', 'g'),
          target('coma-photography-poly-00007', 'g'),
        ]}
        selected={0}
        marks={['missing', 'pending']}
        height={5}
        filterLabel="all photos"
        focused
        width={30}
        showFilenames
      />,
    );
    const lines = (lastFrame() ?? '').split('\n');
    for (const line of lines) expect(Array.from(line)).toHaveLength(30);
    expect(lines[1]).toMatch(/· coma-photog…poly-00006\.jpg│$/u);
    expect(lines[2]).toMatch(/…[^│]*-00007\.jpg ●│$/u);
  });

  it('shows gallery headings when photos come from several galleries', () => {
    const { lastFrame } = render(
      <PhotoList
        targets={[target('a', 'land'), target('b', 'street')]}
        selected={0}
        marks={['missing', 'missing']}
        height={10}
        filterLabel="all photos"
        focused
      />,
    );
    expect(lastFrame()).toContain('land');
    expect(lastFrame()).toContain('street');
  });

  it('scrolls to keep the selected photo visible', () => {
    const targets = Array.from({ length: 30 }, (_, i) =>
      target(`photo-${String(i).padStart(2, '0')}`, 'g'),
    );
    const { lastFrame } = render(
      <PhotoList
        targets={targets}
        selected={25}
        marks={targets.map(() => 'missing' as const)}
        height={8}
        filterLabel="all photos"
        focused
      />,
    );
    expect(lastFrame()).toContain('photo-25');
    expect(lastFrame()).not.toContain('photo-00');
  });
});

describe('Preview', () => {
  let dir: string;
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'obscura-preview-'));
    await writeFile(join(dir, 'broken.jpg'), 'not a jpeg');
  });
  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('shows "no preview" for a photo that cannot be read', async () => {
    const { lastFrame } = render(
      <Preview
        photoPath={join(dir, 'broken.jpg')}
        kind="truecolor"
        box={{ cols: 20, rows: 8 }}
        cellRatio={2}
        imageId={1000}
        writeRaw={() => undefined}
      />,
    );
    await settle(200);
    expect(lastFrame()).toContain('no preview');
  });

  it('shows nothing to load when previews are off', () => {
    const { lastFrame } = render(
      <Preview
        photoPath="/nowhere.jpg"
        kind="none"
        box={{ cols: 20, rows: 8 }}
        cellRatio={2}
        imageId={1000}
        writeRaw={() => undefined}
      />,
    );
    expect(lastFrame()).toContain('preview off');
  });
});

describe('TextField', () => {
  /** A location field that feeds changes back, as the editor does. */
  function Location({
    initial,
    onChange,
    onNavigate,
  }: {
    readonly initial: string;
    readonly onChange: (value: string) => void;
    readonly onNavigate: (to: string) => void;
  }): React.JSX.Element {
    const [value, setValue] = useState(initial);
    return (
      <TextField
        label="Location"
        value={value}
        focused
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
        onNavigate={onNavigate}
        suggestionPool={LOCATIONS}
        slugify={slugifyLocation}
      />
    );
  }
  function location(initial = ''): {
    readonly stdin: ReturnType<typeof render>['stdin'];
    readonly frame: () => string;
    readonly onChange: ReturnType<typeof vi.fn>;
    readonly onNavigate: ReturnType<typeof vi.fn>;
  } {
    const onChange = vi.fn();
    const onNavigate = vi.fn();
    const r = render(
      <Location
        initial={initial}
        onChange={onChange}
        onNavigate={onNavigate}
      />,
    );
    return {
      stdin: r.stdin,
      frame: () => r.lastFrame() ?? '',
      onChange,
      onNavigate,
    };
  }

  it('Enter takes the best match once something is typed', async () => {
    const f = location();
    await settle();
    await type(f.stdin, 'ham');
    await press(f.stdin, KEYS.enter);
    expect(f.onChange).toHaveBeenLastCalledWith('Hamburg, Germany');
    expect(f.onNavigate).toHaveBeenCalledWith('next');
  });

  it('Tab moves on and keeps exactly what was typed', async () => {
    const f = location();
    await settle();
    await type(f.stdin, 'ham');
    await press(f.stdin, KEYS.tab);
    expect(f.onChange).toHaveBeenLastCalledWith('ham');
    expect(f.onNavigate).toHaveBeenCalledWith('next');
  });

  it('→ moves the cursor and never takes a suggestion', async () => {
    const f = location();
    await settle();
    await type(f.stdin, 'ham');
    await press(f.stdin, KEYS.left, KEYS.right, KEYS.right);
    expect(f.onChange).toHaveBeenLastCalledWith('ham');
  });

  it('Enter in a field only passed through keeps its value', async () => {
    const f = location('Hamb');
    await settle();
    await press(f.stdin, KEYS.enter);
    expect(f.onChange).not.toHaveBeenCalled();
    expect(f.onNavigate).toHaveBeenCalledWith('next');
  });

  it('↓ picks another suggestion while the list is open', async () => {
    const f = location();
    await settle();
    await type(f.stdin, 'germany');
    await press(f.stdin, KEYS.down, KEYS.enter);
    expect(f.onChange).toHaveBeenLastCalledWith('Berlin, Germany');
  });

  it('Esc in a field with nothing typed goes straight back', async () => {
    const f = location();
    await settle();
    await press(f.stdin, KEYS.escape);
    expect(f.onNavigate).toHaveBeenCalledWith('exit');
  });

  it('Esc closes the list, then ↓ moves to the next field', async () => {
    const f = location();
    await settle();
    await type(f.stdin, 'ham');
    await press(f.stdin, KEYS.escape);
    expect(f.frame()).not.toContain('Hamburg');
    await press(f.stdin, KEYS.down);
    expect(f.onNavigate).toHaveBeenCalledWith('next');
    expect(f.onChange).toHaveBeenLastCalledWith('ham');
  });

  it('moves between fields with Tab when nothing is typed, Esc leaves', async () => {
    const onNavigate = vi.fn();
    const { stdin } = render(
      <TextField
        label="Title"
        value=""
        focused
        onChange={() => undefined}
        onNavigate={onNavigate}
      />,
    );
    await settle();
    await press(stdin, KEYS.tab, KEYS.shiftTab, KEYS.escape);
    expect(onNavigate.mock.calls).toEqual([['next'], ['previous'], ['exit']]);
  });

  it('shows the start of a long caption when not focused, without blank lines', () => {
    const { lastFrame } = render(
      <TextField
        label="Caption"
        value={'First words here. ' + 'more text '.repeat(30) + 'LAST'}
        focused={false}
        onChange={() => undefined}
        onNavigate={() => undefined}
        multiline
        width={40}
      />,
    );
    const lines = (lastFrame() ?? '').split('\n');
    expect(lines[0]).toContain('First words here.');
    expect(lastFrame()).not.toContain('LAST');
    expect(lines.slice(0, 3).every((l) => l.trim() !== '')).toBe(true);
  });

  it('wraps a multi-line caption', () => {
    const { lastFrame } = render(
      <TextField
        label="Caption"
        value="Rain all day in the harbour, and then some more rain after that"
        focused={false}
        onChange={() => undefined}
        onNavigate={() => undefined}
        multiline
        width={30}
      />,
    );
    expect((lastFrame() ?? '').split('\n').length).toBeGreaterThan(1);
  });
});

describe('TagField', () => {
  /** Feeds changes back into the field, as the editor does. */
  function Controlled({
    initial,
    onChange,
    onNavigate,
  }: {
    readonly initial: readonly string[];
    readonly onChange: (tags: readonly string[]) => void;
    readonly onNavigate: (to: string) => void;
  }): React.JSX.Element {
    const [tags, setTags] = useState(initial);
    return (
      <TagField
        tags={tags}
        focused
        pool={TAGS}
        onChange={(next) => {
          setTags(next);
          onChange(next);
        }}
        onNavigate={onNavigate}
      />
    );
  }

  function tagField(
    tags: readonly string[],
    onChange: (tags: readonly string[]) => void,
    onNavigate: (to: string) => void = () => undefined,
  ): ReturnType<typeof render> {
    return render(
      <Controlled initial={tags} onChange={onChange} onNavigate={onNavigate} />,
    );
  }

  it('Enter takes the best matching tag', async () => {
    const onChange = vi.fn();
    const { stdin } = tagField([], onChange);
    await settle();
    await type(stdin, 'peo');
    await press(stdin, KEYS.enter);
    expect(onChange).toHaveBeenLastCalledWith(['people']);
  });

  it('Tab adds exactly what was typed and moves on', async () => {
    const onChange = vi.fn();
    const onNavigate = vi.fn();
    const { stdin } = tagField([], onChange, onNavigate);
    await settle();
    await type(stdin, 'peo');
    await press(stdin, KEYS.tab);
    expect(onChange).toHaveBeenLastCalledWith(['peo']);
    expect(onNavigate).toHaveBeenCalledWith('next');
  });

  it('comma adds exactly what was typed', async () => {
    const onChange = vi.fn();
    const { stdin } = tagField([], onChange);
    await settle();
    await type(stdin, 'peo,');
    expect(onChange).toHaveBeenLastCalledWith(['peo']);
  });

  it('→ never takes a suggestion', async () => {
    const onChange = vi.fn();
    const { stdin } = tagField([], onChange);
    await settle();
    await type(stdin, 'peo');
    await press(stdin, KEYS.right);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('← at the start of the typed text moves on to the tags', async () => {
    const onChange = vi.fn();
    const { stdin } = tagField(['street'], onChange);
    await settle();
    await type(stdin, 'ab');
    await press(stdin, KEYS.left, KEYS.left, KEYS.left, KEYS.backspace);
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('adds a lowercase tag on comma', async () => {
    const onChange = vi.fn();
    const { stdin } = tagField([], onChange);
    await settle();
    await type(stdin, 'People,');
    expect(onChange).toHaveBeenLastCalledWith(['people']);
  });

  it('removes the last tag with Backspace in an empty input', async () => {
    const onChange = vi.fn();
    const { stdin } = tagField(['street', 'people'], onChange);
    await settle();
    await press(stdin, KEYS.backspace);
    expect(onChange).toHaveBeenLastCalledWith(['street']);
  });

  it('← selects a tag and Backspace removes it, from the middle too', async () => {
    const onChange = vi.fn();
    const { stdin } = tagField(['street', 'harbour', 'night'], onChange);
    await settle();
    await press(stdin, KEYS.left, KEYS.left, KEYS.backspace);
    expect(onChange).toHaveBeenLastCalledWith(['street', 'night']);
  });

  it('removes several selected tags in a row', async () => {
    const onChange = vi.fn();
    const { stdin } = tagField(['street', 'harbour', 'night'], onChange);
    await settle();
    await press(stdin, KEYS.left, KEYS.left, KEYS.backspace, KEYS.backspace);
    expect(onChange).toHaveBeenLastCalledWith(['night']);
  });

  it('Delete removes the selected tag as well', async () => {
    const onChange = vi.fn();
    const { stdin } = tagField(['street', 'harbour'], onChange);
    await settle();
    await press(stdin, KEYS.left, KEYS.left, KEYS.delete);
    expect(onChange).toHaveBeenLastCalledWith(['harbour']);
  });

  it('shows which tag is selected', async () => {
    const { stdin, lastFrame } = tagField(
      ['street', 'harbour'],
      () => undefined,
    );
    await settle();
    await press(stdin, KEYS.left);
    expect(lastFrame()).toContain('[harbour ✕]');
    expect(lastFrame()).not.toContain('[street');
  });

  it('→ past the last tag and typing both go back to the input', async () => {
    const onChange = vi.fn();
    const { stdin, lastFrame } = tagField(['street', 'harbour'], onChange);
    await settle();
    await press(stdin, KEYS.left, KEYS.right);
    expect(lastFrame()).not.toContain('[harbour');
    await press(stdin, KEYS.left);
    await type(stdin, 'night,');
    expect(onChange).toHaveBeenLastCalledWith(['street', 'harbour', 'night']);
  });

  it('hints at a similar existing tag', async () => {
    const { stdin, lastFrame } = tagField([], () => undefined);
    await settle();
    await type(stdin, 'streetphotography');
    expect(lastFrame()).toContain('similar to street-photography');
  });
});

describe('LicenseField', () => {
  function Controlled({
    initial,
    onChange,
  }: {
    readonly initial: string | undefined;
    readonly onChange: (value: string | null) => void;
  }): React.JSX.Element {
    const [value, setValue] = useState(initial);
    return (
      <LicenseField
        value={value}
        defaultLicense="CC-BY-4.0"
        focused
        onChange={(next) => {
          setValue(next ?? undefined);
          onChange(next);
        }}
        onNavigate={() => undefined}
      />
    );
  }
  const LAST = KNOWN_LICENSE_TYPES[KNOWN_LICENSE_TYPES.length - 1] ?? '';

  it('→ passes "custom text" without typing and wraps to the site default', async () => {
    const onChange = vi.fn();
    const { stdin, lastFrame } = render(
      <Controlled initial={LAST} onChange={onChange} />,
    );
    await settle();
    await press(stdin, KEYS.right);
    expect(lastFrame()).toContain('custom text… (Enter to type)');
    expect(onChange).not.toHaveBeenCalled();
    await press(stdin, KEYS.right);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('← wraps from the site default past "custom text" to the last license', async () => {
    const onChange = vi.fn();
    const { stdin } = render(
      <Controlled initial={undefined} onChange={onChange} />,
    );
    await settle();
    await press(stdin, KEYS.left, KEYS.left);
    expect(onChange).toHaveBeenLastCalledWith(LAST);
  });

  it('Enter on "custom text" starts typing, Enter keeps the text', async () => {
    const onChange = vi.fn();
    const { stdin } = render(<Controlled initial={LAST} onChange={onChange} />);
    await settle();
    await press(stdin, KEYS.right, KEYS.enter);
    await type(stdin, 'Ask me');
    await press(stdin, KEYS.enter);
    expect(onChange).toHaveBeenLastCalledWith('Ask me');
  });

  it('keeps typed custom text on Ctrl+C', async () => {
    const onChange = vi.fn();
    const { stdin } = render(<Controlled initial={LAST} onChange={onChange} />);
    await settle();
    await press(stdin, KEYS.right, KEYS.enter);
    await type(stdin, 'Ask me');
    await press(stdin, KEYS.ctrlC);
    expect(onChange).toHaveBeenLastCalledWith('Ask me');
  });

  it('chooses the site default with null', async () => {
    const onChange = vi.fn();
    const { stdin } = render(
      <LicenseField
        value="all-rights-reserved"
        defaultLicense="CC-BY-4.0"
        focused
        onChange={onChange}
        onNavigate={() => undefined}
      />,
    );
    await settle();
    await press(stdin, KEYS.left);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});

describe('KeyBar', () => {
  const text = (line: readonly { key: string; action: string }[]): string =>
    ` ${line.map((h) => `${h.key} ${h.action}`).join(' · ')}`;

  it('fits the list keys on one line when there is room', () => {
    expect(keyBarLines('list', 140)).toHaveLength(1);
  });

  it('wraps onto a second line at 80 columns instead of cutting off', () => {
    const lines = keyBarLines('list', 80);
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(text(line).length).toBeLessThanOrEqual(80);
    expect(lines.flat().map((h) => h.key)).toEqual([
      '↑↓',
      'Tab',
      'u',
      'p',
      'h',
      'f',
      's',
      'n',
      'g',
      'q',
    ]);
  });

  it('shows PgUp/PgDn for the photos inside the fields', () => {
    for (const context of ['field', 'tags'] as const) {
      expect(
        keyBarLines(context, 140)
          .flat()
          .some((h) => h.key === 'PgUp/PgDn' && h.action === 'photo'),
      ).toBe(true);
    }
  });

  it('shows every hint in full at 80 columns', () => {
    const { lastFrame } = render(<KeyBar context="list" width={80} />);
    expect(lastFrame()).toContain('p copy previous');
    expect(lastFrame()).toContain('q quit');
  });

  it('says Enter takes a suggestion and Tab moves on', () => {
    const field = render(<KeyBar context="field" />).lastFrame() ?? '';
    expect(field).toContain('Enter take suggestion');
    expect(field).not.toContain('Tab take');
    const tags = render(<KeyBar context="tags" />).lastFrame() ?? '';
    expect(tags).toContain(', add as typed');
  });

  it('explains removing tags in the tag field', () => {
    const { lastFrame } = render(<KeyBar context="tags" />);
    expect(lastFrame()).toContain('← select tag');
    expect(lastFrame()).toContain('⌫ remove');
  });

  it('lists the list keys', () => {
    const { lastFrame } = render(<KeyBar context="list" />);
    for (const hint of [
      '↑↓ photo',
      'Tab fields',
      'u undo',
      'p copy previous',
      's sort',
      'n names',
      'f filter',
      'q quit',
    ]) {
      expect(lastFrame()).toContain(hint);
    }
  });
});

describe('photo counts', () => {
  it('the list footer says how many photos the filter leaves', () => {
    const { lastFrame } = render(
      <PhotoList
        targets={[target('a', 'land'), target('b', 'land')]}
        selected={0}
        marks={['missing', 'missing']}
        height={10}
        filterLabel="missing caption"
        total={24}
        focused
      />,
    );
    expect(lastFrame()).toMatch(/│missing caption +2 of 24│/u);
  });

  describe('GalleryPicker', () => {
    const gallery = (slug: string, title: string): GalleryEntry => ({
      slug,
      title,
      listed: true,
    });
    const picker = (): string =>
      render(
        <GalleryPicker
          galleries={[
            gallery('street', 'Street'),
            gallery('land', 'Landscapes of the North'),
            gallery('post-assets', 'Post Assets'),
          ]}
          counts={
            new Map([
              ['street', { photos: 48, incomplete: 12, hidden: 0 }],
              ['land', { photos: 6, incomplete: 0, hidden: 0 }],
            ])
          }
          onPick={() => undefined}
          onCancel={() => undefined}
        />,
      ).lastFrame() ?? '';
    const row = (out: string, name: string): string =>
      out.split('\n').find((l) => l.includes(name)) ?? '';

    it('aligns photo counts, bars and status in columns', () => {
      const out = picker();
      const rows = ['Street', 'Landscapes', 'Post Assets', 'All galleries'].map(
        (name) => row(out, name),
      );
      const at = (needle: RegExp): number[] =>
        rows.map((r) => r.search(needle));
      expect(new Set(at(/photos?/u)).size).toBe(1);
      const bars = [rows[0], rows[1], rows[3]].map((r) =>
        (r ?? '').search(/[█░]/u),
      );
      expect(new Set(bars).size).toBe(1);
    });

    it('shows how much is done per gallery', () => {
      const out = picker();
      expect(row(out, 'Street')).toMatch(/48 photos +█+░+ +12 incomplete/u);
      expect(row(out, 'Landscapes')).toMatch(/6 photos +█{10} +complete/u);
      // Ends where "12 incomplete" ends, the bar's place left blank
      const end = (name: string, word: string): number =>
        row(out, name).indexOf(word) + word.length;
      expect(row(out, 'Post Assets')).toMatch(/0 photos +empty/u);
      expect(end('Post Assets', 'empty')).toBe(end('Street', 'incomplete'));
      expect(row(out, 'All galleries')).toMatch(/54 photos .*12 incomplete/u);
    });

    describe('unlisted galleries and hidden photos', () => {
      const entries: GalleryEntry[] = [
        { slug: 'street', title: 'Street', listed: true },
        { slug: 'post-assets', title: 'Post Assets', listed: false },
        { slug: 'land', title: 'Landscapes', listed: true },
      ];
      const counts = new Map([
        ['street', { photos: 48, incomplete: 12, hidden: 0 }],
        ['post-assets', { photos: 7, incomplete: 0, hidden: 0 }],
        ['land', { photos: 6, incomplete: 0, hidden: 2 }],
      ]);
      const draw = (
        props: Partial<React.ComponentProps<typeof GalleryPicker>> = {},
      ) =>
        render(
          <GalleryPicker
            galleries={entries}
            counts={counts}
            onPick={() => undefined}
            onCancel={() => undefined}
            {...props}
          />,
        );

      it('marks unlisted galleries in a column of their own', () => {
        const out = draw().lastFrame() ?? '';
        const rows = [
          'Street',
          'Post Assets',
          'Landscapes',
          'All galleries',
        ].map((name) => row(out, name));
        expect(rows[1]).toContain('⊘');
        expect(rows[0]).not.toContain('⊘');
        expect(rows[3]).not.toContain('⊘');
        expect(new Set(rows.map((r) => r.search(/photos?/u))).size).toBe(1);
        expect(new Set(rows.map((r) => r.search(/[A-Z]/u))).size).toBe(1);
        const marker = rows[1]?.indexOf('⊘') ?? -1;
        expect(marker).toBeGreaterThan(rows[1]?.indexOf('Post Assets') ?? 0);
        expect(marker).toBeLessThan(rows[1]?.search(/\d+ photos/u) ?? 0);
      });

      it('counts hidden photos per gallery and in total', () => {
        const out = draw().lastFrame() ?? '';
        expect(row(out, 'Landscapes')).toMatch(/complete +· 2 hidden\s*│?$/u);
        expect(row(out, 'Street')).not.toContain('hidden');
        expect(row(out, 'All galleries')).toMatch(/· 2 hidden/u);
      });

      it('puts hidden counts in a right-aligned column', () => {
        const out =
          draw({
            counts: new Map([
              ['street', { photos: 109, incomplete: 106, hidden: 12 }],
              ['post-assets', { photos: 9, incomplete: 8, hidden: 5 }],
              ['land', { photos: 6, incomplete: 0, hidden: 1 }],
            ]),
          }).lastFrame() ?? '';
        const hidden = (name: string): string =>
          / · +\d+ hidden/u.exec(row(out, name))?.[0] ?? '';
        expect(hidden('Street')).toBe(' · 12 hidden');
        expect(hidden('Post Assets')).toBe(' ·  5 hidden');
        expect(hidden('Landscapes')).toBe(' ·  1 hidden');
        expect(hidden('All galleries')).toBe(' · 18 hidden');
        const starts = [
          'Street',
          'Post Assets',
          'Landscapes',
          'All galleries',
        ].map((name) => row(out, name).indexOf(hidden(name)));
        expect(new Set(starts).size).toBe(1);
      });

      it('right-aligns the incomplete counts and complete', () => {
        const out =
          draw({
            counts: new Map([
              ['street', { photos: 109, incomplete: 106, hidden: 0 }],
              ['post-assets', { photos: 9, incomplete: 8, hidden: 5 }],
              ['land', { photos: 6, incomplete: 0, hidden: 0 }],
            ]),
          }).lastFrame() ?? '';
        expect(row(out, 'Street')).toMatch(/[█░] {2}106 incomplete/u);
        expect(row(out, 'Post Assets')).toMatch(
          /[█░] {2} {2}8 incomplete · 5 hidden/u,
        );
        expect(row(out, 'Landscapes')).toMatch(/█ {2} {6}complete/u);
      });

      it('leaves out the bars when the rows would not fit, all at once', () => {
        const wide = new Map([
          ['street', { photos: 109, incomplete: 106, hidden: 12 }],
          ['land', { photos: 6, incomplete: 0, hidden: 1 }],
        ]);
        const long = entries.map((g) =>
          g.slug === 'land' ? { ...g, title: 'United States of America' } : g,
        );
        const at = (width: number): string =>
          draw({ galleries: long, counts: wide, width }).lastFrame() ?? '';
        // The widest row takes 82 columns, the box around it 6 more.
        expect(at(88)).toMatch(/[█░]/u);
        const narrow = at(87);
        expect(narrow).not.toMatch(/[█░]/u);
        expect(row(narrow, 'Street')).toMatch(
          /109 photos {3}106 incomplete · 12 hidden/u,
        );
        expect(row(narrow, 'United States')).toMatch(
          / {2}6 photos {9}complete · {2}1 hidden/u,
        );
        expect(row(narrow, 'Post Assets')).toMatch(/0 photos {12}empty/u);
      });

      it('leaves no gap before complete when nothing is incomplete', () => {
        const out =
          draw({
            counts: new Map([
              ['street', { photos: 48, incomplete: 0, hidden: 0 }],
            ]),
          }).lastFrame() ?? '';
        expect(row(out, 'Street')).toMatch(/█ {2}complete/u);
      });

      it('calls onToggle with the selected gallery on h', async () => {
        const onToggle = vi.fn();
        const r = draw({ onToggle });
        await press(r.stdin, KEYS.down, 'h');
        expect(onToggle).toHaveBeenCalledWith(['post-assets']);
        await press(r.stdin, KEYS.down, KEYS.down, 'h');
        expect(onToggle).toHaveBeenLastCalledWith([
          'street',
          'post-assets',
          'land',
        ]);
      });

      it('shows the h key only when asked to', () => {
        expect(draw({ showToggleKey: true }).lastFrame()).toContain(
          'hide/show',
        );
        expect(draw().lastFrame()).not.toContain('hide/show');
      });

      it('starts a new line at a line break in the status', () => {
        const out =
          draw({ status: 'First part.\nSecond part.' }).lastFrame() ?? '';
        const lines = out.split('\n');
        const at = lines.findIndex((l) => l.includes('First part.'));
        expect(lines[at]).not.toContain('Second part.');
        expect(lines[at + 1]).toContain('Second part.');
      });

      it('wraps a long status line instead of widening the box', () => {
        const width = (frame: string | undefined): number =>
          Math.max(...(frame ?? '').split('\n').map((l) => l.trimEnd().length));
        // Centred as in the app, so the box shrinks to its content.
        const centred = (status?: string): string =>
          render(
            <Box width={100} flexDirection="column" alignItems="center">
              <GalleryPicker
                galleries={entries}
                counts={counts}
                onPick={() => undefined}
                onCancel={() => undefined}
                {...(status === undefined ? {} : { status })}
              />
            </Box>,
          ).lastFrame() ?? '';
        const plain = centred();
        const status =
          'Unlisted Post Assets: no longer on the gallery overview. · backup in site/config/.backups/';
        const withStatus = centred(status);
        expect(width(withStatus)).toBe(width(plain));
        const text = withStatus
          .split('\n')
          .map((l) => l.replace(/^\s*│\s*|\s*│\s*$/gu, ''))
          .join(' ');
        expect(text).toContain('backup in site/config/.backups/');
      });

      it('shows a status line', () => {
        expect(draw({ status: 'Listed Street again.' }).lastFrame()).toContain(
          'Listed Street again.',
        );
      });

      it('reports every key to onInput', async () => {
        const onInput = vi.fn();
        const r = draw({ onInput });
        await press(r.stdin, KEYS.down);
        expect(onInput).toHaveBeenCalledTimes(1);
      });
    });
  });
});

describe('wrapWords', () => {
  it('breaks between words, never starting a line with a space', () => {
    expect(wrapWords('aa bb cc dd', 5)).toEqual(['aa bb', 'cc dd']);
    expect(wrapWords('aa bb cc', 6)).toEqual(['aa bb', 'cc']);
  });

  it('keeps a word longer than the width on a line of its own', () => {
    expect(wrapWords('a site/config/.backups/ b', 8)).toEqual([
      'a',
      'site/config/.backups/',
      'b',
    ]);
  });
});

describe('warningLines', () => {
  const W = (text: string, details: string[] = []): Message => ({
    kind: 'warning',
    text,
    details,
  });

  it('puts the icon before each warning and indents its details', () => {
    expect(warningLines([W('Bad value.', ['Fix it.'])], 40, 10)).toEqual([
      '⚠ Bad value.',
      '  Fix it.',
    ]);
  });

  it('wraps long lines under the text, not under the icon', () => {
    expect(warningLines([W('aaaa bbbb cccc')], 11, 10)).toEqual([
      '⚠ aaaa bbbb',
      '  cccc',
    ]);
  });

  it('shows whole warnings only and counts the rest', () => {
    expect(
      warningLines([W('One.', ['a']), W('Two.', ['b']), W('Three.')], 80, 3),
    ).toEqual([
      '⚠ One.',
      '  a',
      '… 2 more warnings: enlarge the window, or run npm run validate.',
    ]);
  });

  it('is empty when not even one warning fits', () => {
    expect(warningLines([W('One.', ['a']), W('Two.')], 80, 1)).toEqual([]);
    expect(warningLines([], 80, 10)).toEqual([]);
  });
});

describe('statusLines', () => {
  it('keeps line breaks and wraps within the width', () => {
    expect(statusLines('aa bb cc\ndd', 5, 3)).toEqual(['aa bb', 'cc', 'dd']);
  });

  it('cuts after the last allowed line, marking it with …', () => {
    expect(statusLines('aa bb cc dd ee', 5, 2)).toEqual(['aa bb', 'cc d…']);
    expect(statusLines('aaaaa bbbbb ccccc', 5, 2)).toEqual(['aaaaa', 'bbbb…']);
  });
});

describe('ListedField', () => {
  function Controlled({
    initial,
    unreadable,
    onChange,
  }: {
    readonly initial: boolean;
    readonly unreadable?: string;
    readonly onChange: (value: boolean) => void;
  }): React.JSX.Element {
    const [value, setValue] = useState(initial);
    return (
      <ListedField
        value={value}
        {...(unreadable === undefined ? {} : { unreadable })}
        focused
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
        onNavigate={() => undefined}
      />
    );
  }

  it('shows yes for a listed photo; Space hides it, → shows it again', async () => {
    const onChange = vi.fn();
    const { stdin, lastFrame } = render(
      <Controlled initial onChange={onChange} />,
    );
    await settle();
    expect(lastFrame()).toMatch(/Listed +◂ yes ▸/u);
    await press(stdin, ' ');
    expect(onChange).toHaveBeenLastCalledWith(false);
    expect(lastFrame()).toContain('◂ no ▸');
    await press(stdin, KEYS.right);
    expect(onChange).toHaveBeenLastCalledWith(true);
  });

  it('notes a value it cannot read', async () => {
    const { lastFrame } = render(
      <Controlled initial unreadable={'"false"'} onChange={() => undefined} />,
    );
    await settle();
    expect(lastFrame()).toContain(
      `listed: "false" isn't read; any change fixes it`,
    );
  });

  it('names an empty value', () => {
    const { lastFrame } = render(
      <ListedField
        value
        unreadable=""
        focused={false}
        onChange={() => undefined}
        onNavigate={() => undefined}
      />,
    );
    expect(lastFrame()).toContain('listed: with no value');
  });
});

describe('PhotoList: hidden photos', () => {
  it('marks a hidden photo with ⊘, before ●, within the width', () => {
    const { lastFrame } = render(
      <PhotoList
        targets={[
          target('a', 'g', 'Alpha'),
          target('b', 'g', 'A very long title that will not fit at all'),
        ]}
        selected={0}
        marks={['missing', 'pending']}
        hidden={[false, true]}
        height={5}
        filterLabel="all photos"
        focused
      />,
    );
    const lines = (lastFrame() ?? '').split('\n');
    expect(lines[1]).not.toContain('⊘');
    expect(lines[2]).toMatch(/ ⊘ ●│$/u);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(30);
  });

  it('grows with the window: a third of it, from 30 to 44 columns', () => {
    expect(listWidth(80)).toBe(30);
    expect(listWidth(120)).toBe(40);
    expect(listWidth(200)).toBe(44);
  });
});
