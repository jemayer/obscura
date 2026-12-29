import { describe, expect, it } from 'vitest';
import { isMap, parseDocument, type YAMLMap } from 'yaml';
import {
  onlyKeysChanged,
  removeKey,
  setKey,
  type YamlValue,
} from '../src/yaml-edit.js';

function root(text: string): YAMLMap | null {
  const { contents } = parseDocument(text);
  return isMap(contents) ? contents : null;
}

const set = (text: string, key: string, value: YamlValue): string =>
  setKey(text, root(text), key, value);

const remove = (text: string, key: string): string => {
  const map = root(text);
  if (!map) throw new Error('no mapping');
  return removeKey(text, map, key);
};

describe('setKey', () => {
  it.each<[string, string, string, YamlValue, string]>([
    [
      'keeps a comment after the value, and other spellings',
      'title:   007 # note\ncamera: 0x1F\n',
      'title',
      'Red',
      'title:   Red # note\ncamera: 0x1F\n',
    ],
    [
      'changes the last key',
      'title: 007\ncaption: old\n',
      'caption',
      'new',
      'title: 007\ncaption: new\n',
    ],
    [
      'adds a list with Windows line endings',
      'title: a\r\ncaption: b\r\n',
      'tags',
      ['x', '1.10'],
      'title: a\r\ncaption: b\r\ntags:\r\n  - x\r\n  - "1.10"\r\n',
    ],
    [
      'adds a key without a final line break',
      'title: a',
      'listed',
      false,
      'title: a\nlisted: false',
    ],
    ['fills an empty file', '', 'title', 'A', 'title: A\n'],
    [
      'keeps the comments of a file without keys',
      '# mine\n',
      'title',
      'A',
      '# mine\ntitle: A\n',
    ],
    [
      'fills an empty value',
      'title:\ncaption: b\n',
      'title',
      'A',
      'title: A\ncaption: b\n',
    ],
    [
      'fills an empty value before a comment',
      'title: # todo\ncaption: b\n',
      'title',
      'A',
      'title: A # todo\ncaption: b\n',
    ],
    [
      'turns a bracket list into lines',
      'tags: [1.10, a]\nlens: 50.0\n',
      'tags',
      ['1.10', 'a', 'b'],
      'tags:\n  - "1.10"\n  - a\n  - b\nlens: 50.0\n',
    ],
    [
      'replaces a list, keeping the comment after its key',
      'tags: # mine\n  - a\n  - b\n# next\nlens: x\n',
      'tags',
      ['c'],
      'tags: # mine\n  - c\n# next\nlens: x\n',
    ],
    [
      'empties a list',
      'tags:\n  - a\n  - b\nlens: x\n',
      'tags',
      [],
      'tags: []\nlens: x\n',
    ],
    [
      'leaves a value over several lines alone',
      'title: a\ncaption: |\n  one\n\n  two\nlens: x\n',
      'title',
      'b',
      'title: b\ncaption: |\n  one\n\n  two\nlens: x\n',
    ],
    [
      'leaves a folded quoted value alone',
      'title: a\ncaption: "one\n  two"\n',
      'title',
      'b',
      'title: b\ncaption: "one\n  two"\n',
    ],
    [
      'replaces a value over several lines',
      'title: a\ncaption: |\n  one\n  two\nlens: x\n',
      'caption',
      'c',
      'title: a\ncaption: c\nlens: x\n',
    ],
    [
      'writes a text over several lines',
      'caption: a\nlens: x\n',
      'caption',
      'one\ntwo',
      'caption: |-\n  one\n  two\nlens: x\n',
    ],
    [
      'edits a mapping in braces',
      '{title: a, lens: x}\n',
      'title',
      'b, c',
      '{title: "b, c", lens: x}\n',
    ],
    [
      'adds to a mapping in braces',
      '{title: a}\n',
      'tags',
      ['x', 'y'],
      '{title: a, tags: [ x, y ]}\n',
    ],
    [
      'adds a key after a byte order mark',
      '\uFEFFtitle: a\n',
      'tags',
      ['x'],
      '\uFEFFtitle: a\ntags:\n  - x\n',
    ],
    [
      'keeps a comment between key and value',
      'title:\n  # my note\n  Red\nlens: x\n',
      'title',
      'Blue',
      'title:\n  # my note\n  Blue\nlens: x\n',
    ],
    [
      'keeps a comment between key and list',
      'tags:\n  # mine\n  - a\n  - b\n',
      'tags',
      ['c'],
      'tags:\n  # mine\n  - c\n',
    ],
    [
      'keeps a byte order mark',
      '\uFEFFtitle: a\nlens: x\n',
      'title',
      'b',
      '\uFEFFtitle: b\nlens: x\n',
    ],
  ])('%s', (_name, text, key, value, expected) => {
    expect(set(text, key, value)).toBe(expected);
  });

  it('keeps a comment out of a text over several lines', () => {
    const next = set('caption: a # note\n', 'caption', 'one\ntwo');
    expect(parseDocument(next).toJS()).toEqual({ caption: 'one\ntwo' });
    expect(next).toContain('# note');
  });

  it('writes a long text on one line', () => {
    const long = 'word '.repeat(60).trim();
    expect(set('caption: a\n', 'caption', long)).toBe(`caption: ${long}\n`);
  });
});

describe('removeKey', () => {
  it.each<[string, string, string]>([
    [
      'license: X\n# about lens\nlens: x\n',
      'license',
      '# about lens\nlens: x\n',
    ],
    ['title: a\nlicense: X # why\nlens: x\n', 'license', 'title: a\nlens: x\n'],
    ['title: a\nlicense: X', 'license', 'title: a\n'],
    ['# mine\nlicense: X\n', 'license', '# mine\n'],
    ['{license: X, title: a}\n', 'license', '{title: a}\n'],
    ['{license: X}\n', 'license', '{}\n'],
    ['title: a\n', 'license', 'title: a\n'],
  ])('%j without %s', (text, key, expected) => {
    expect(remove(text, key)).toBe(expected);
  });
});

describe('onlyKeysChanged', () => {
  const before = 'title: 007\ncaption: a\n';

  it.each<[string, string, boolean]>([
    ['the key itself', 'title: 007\ncaption: b\n', true],
    ['the key removed', 'title: 007\n', true],
    ['another key respelled', 'title: 7\ncaption: b\n', false],
    ['another key removed', 'caption: b\n', false],
    ['another key added', 'title: 007\ncaption: b\nlens: x\n', false],
    ['a YAML error', 'title: 007\ncaption: "b\n', false],
  ])('%s', (_name, after, expected) => {
    expect(onlyKeysChanged(before, after, ['caption'])).toBe(expected);
  });

  it('allows a new key in an empty file', () => {
    expect(onlyKeysChanged('# mine\n', '# mine\ntitle: a\n', ['title'])).toBe(
      true,
    );
  });
});
