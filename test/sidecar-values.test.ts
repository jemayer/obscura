import { describe, expect, it } from 'vitest';
import { renderMessage } from '../src/messages.js';
import {
  parseSidecar,
  unreadableValueWarning,
  type SidecarValues,
} from '../src/sidecar-values.js';

function read(yaml: string): SidecarValues {
  const values = parseSidecar(yaml);
  if (!values) throw new Error('empty sidecar');
  return values;
}

describe('parseSidecar: names and free text', () => {
  it.each([
    ['007', '007'],
    ['1.10', '1.10'],
    ['0x1F', '0x1F'],
    ['1984', '1984'],
    ['1e3', '1e3'],
    ['true', 'true'],
    ['"007"', '007'],
    ['~', ''],
    ['null', ''],
    ['', ''],
    ['007 # note', '007'],
  ])('title: %s reads as "%s"', (typed, expected) => {
    const values = read(`title: ${typed}\n`);
    expect(values.title).toBe(expected);
    expect(values.unreadable).toEqual([]);
  });

  it.each([
    'location',
    'caption',
    'photographer',
    'camera',
    'license',
  ] as const)('%s: 007 stays as typed', (field) => {
    expect(read(`${field}: 007\n`)[field]).toBe('007');
  });

  it('keeps tags as typed', () => {
    const values = read('tags: [1.10, 2024, berlin]\n');
    expect(values.tags).toEqual(['1.10', '2024', 'berlin']);
    expect(values.unreadable).toEqual([]);
  });

  it('skips empty tags without reporting them', () => {
    const values = read('tags:\n  - street\n  -\n  - ""\n');
    expect(values.tags).toEqual(['street']);
    expect(values.unreadable).toEqual([]);
  });

  it('has no tags for an empty tags key', () => {
    expect(read('title: a\ntags:\n').tags).toEqual([]);
    expect(read('title: a\ntags:\n').unreadable).toEqual([]);
  });

  it('resolves an alias', () => {
    expect(read('title: &t 007\ncaption: *t\n').caption).toBe('007');
  });

  it('leaves out blank optional fields', () => {
    const values = read('camera: "  "\nlens:\nlicense: ""\nphotographer: ~\n');
    expect(values).not.toHaveProperty('camera');
    expect(values).not.toHaveProperty('lens');
    expect(values).not.toHaveProperty('license');
    expect(values).not.toHaveProperty('photographer');
  });
});

describe('parseSidecar: measurements', () => {
  it('reads a plain number as lens or shutter speed without trailing zeros', () => {
    expect(read('lens: 50.0\n').lens).toBe('50');
    expect(read('shutter_speed: 2.0\n').shutter_speed).toBe('2');
    expect(read('lens: "50.0 mm"\n').lens).toBe('50.0 mm');
    expect(read('shutter_speed: 1/250\n').shutter_speed).toBe('1/250');
  });

  // Obscura 0.6.1 and older generated sidecars with "2s" (obscura-yai2)
  it('reads a shutter speed without its unit', () => {
    expect(read('shutter_speed: 2s\n').shutter_speed).toBe('2');
    expect(read('shutter_speed: 2.50000009999998s\n').shutter_speed).toBe(
      '2.5',
    );
    expect(read('shutter_speed: 1/250s\n').shutter_speed).toBe('1/250');
    expect(read('shutter_speed:\n')).not.toHaveProperty('shutter_speed');
  });

  it('reads a generated "1/Infinity" as no shutter speed (obscura-3hqv)', () => {
    const values = read('shutter_speed: 1/Infinity\n');
    expect(values).not.toHaveProperty('shutter_speed');
    expect(values.unreadable).toEqual([]);
  });

  it('reads units and rounds focal length and aperture', () => {
    expect(read('focal_length: 50mm\n').focal_length).toBe(50);
    expect(read('focal_length: 8.23423451\n').focal_length).toBe(8.23);
    expect(read('aperture: f/2.8\n').aperture).toBe(2.8);
    expect(read('iso: ISO 200\n').iso).toBe(200);
    expect(read('iso: "200"\n').iso).toBe(200);
    expect(read('gps_lat: 52.520008123\n').gps_lat).toBe(52.520008123);
  });

  it('leaves out empty number fields without reporting them', () => {
    const values = read('iso:\naperture: ""\n');
    expect(values).not.toHaveProperty('iso');
    expect(values).not.toHaveProperty('aperture');
    expect(values.unreadable).toEqual([]);
  });
});

describe('parseSidecar: values that cannot be read', () => {
  it.each([
    ['tags: street, berlin', 'tags', 'street, berlin'],
    ['tags: 2024', 'tags', '2024'],
    ['title: [a, b]', 'title', '[a, b]'],
    ['title: {a: b}', 'title', '{a: b}'],
    ['focal_length: wide', 'focal_length', 'wide'],
    ['iso: true', 'iso', 'true'],
    ['date: last summer', 'date', 'last summer'],
    ['date: 2024-02-30', 'date', '2024-02-30'],
    ['date: 2024', 'date', '2024'],
  ])('reports %s', (yaml, field, value) => {
    expect(read(`${yaml}\n`).unreadable).toEqual([{ field, value }]);
  });

  it('reports a tag that is a mapping and keeps the others', () => {
    const values = read('tags:\n  - Berlin: Mitte\n  - street\n  - [a]\n');
    expect(values.tags).toEqual(['street']);
    expect(values.unreadable).toEqual([
      { field: 'tags', value: 'Berlin: Mitte, [a]' },
    ]);
  });

  it('writes a value over several lines on one, and shortens it', () => {
    const [value] = read(`title:\n  - one\n  - ${'x'.repeat(99)}\n`).unreadable;
    expect(value?.value).toMatch(/^- one - x+…$/u);
    expect(value?.value).toHaveLength(60);
  });

  it.each([
    'date: 2024-06-15',
    'date: "2024:06:15 10:00:00"',
    'date: June 15, 2024',
    'date:',
    'date: ""',
    'date: 1970-01-01', // a camera's placeholder: no date, as in EXIF
  ])('accepts %s', (yaml) => {
    expect(read(`title: a\n${yaml}\n`).unreadable).toEqual([]);
  });

  it('leaves listed to its own warning', () => {
    const values = read('listed: "false"\n');
    expect(values.listed).toBe('invalid');
    expect(values.listedValue).toBe('false');
    expect(values.unreadable).toEqual([]);
  });

  it('says what to write instead', () => {
    const path = 'site/content/photos/street/a.yaml';
    const shown = (
      field: 'tags' | 'title' | 'aperture' | 'date',
      value: string,
    ) => renderMessage(unreadableValueWarning(path, { field, value }));
    expect(shown('tags', 'a, b')).toContain(
      `${path}: tags "a, b" can't be read.`,
    );
    expect(shown('tags', 'a, b')).toContain(
      'Write tags as a list, one per line: "- street". A tag with a colon needs double quotes.',
    );
    expect(shown('title', '[a]')).toContain(
      'Write plain text, in double quotes if it has a colon or a bracket.',
    );
    expect(shown('date', 'last summer')).toContain(
      'Write the date as YYYY-MM-DD, for example date: 2024-06-15.',
    );
    expect(shown('aperture', 'open')).toContain(
      'Write a number, for example aperture: 2.8.',
    );
  });
});

describe('parseSidecar: whole files', () => {
  it.each(['', '\n', '# only a comment\n'])('is undefined for %j', (yaml) => {
    expect(parseSidecar(yaml)).toBeUndefined();
  });

  it('throws on a YAML error', () => {
    expect(() => parseSidecar('title: "a\n')).toThrow();
    expect(() => parseSidecar('title: a\ntitle: b\n')).toThrow();
  });

  it.each(['- a\n', 'just text\n'])('throws without fields: %j', (yaml) => {
    expect(() => parseSidecar(yaml)).toThrow(
      'No fields found, expected lines like "title: …"',
    );
  });
});
