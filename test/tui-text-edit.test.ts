import { describe, expect, it } from 'vitest';
import type { Key } from 'ink';
import {
  editText,
  wrapText,
  type TextEditState,
} from '../src/tui/text-edit.js';

const NO_KEY: Key = {
  upArrow: false,
  downArrow: false,
  leftArrow: false,
  rightArrow: false,
  pageDown: false,
  pageUp: false,
  home: false,
  end: false,
  return: false,
  escape: false,
  ctrl: false,
  shift: false,
  tab: false,
  backspace: false,
  delete: false,
  meta: false,
  super: false,
  hyper: false,
  capsLock: false,
  numLock: false,
};
const key = (k: Partial<Key>): Key => ({ ...NO_KEY, ...k });
const at = (value: string, cursor = value.length): TextEditState => ({
  value,
  cursor,
});

describe('editText', () => {
  it('inserts typed text at the cursor', () => {
    expect(editText(at('Hamurg', 3), 'b', NO_KEY)).toEqual(at('Hamburg', 4));
  });

  it('deletes before the cursor with backspace', () => {
    expect(editText(at('Hamb'), '', key({ backspace: true }))).toEqual(
      at('Ham'),
    );
    expect(editText(at('Ham', 0), '', key({ backspace: true }))).toEqual(
      at('Ham', 0),
    );
  });

  it('deletes after the cursor with delete (⌫ arrives as backspace)', () => {
    expect(editText(at('Brlin', 2), '', key({ delete: true }))).toEqual(
      at('Brin', 2),
    );
    expect(editText(at('Ham'), '', key({ delete: true }))).toEqual(at('Ham'));
  });

  it('moves the cursor with arrows, home and end', () => {
    expect(editText(at('abc'), '', key({ leftArrow: true }))).toEqual(
      at('abc', 2),
    );
    expect(editText(at('abc', 1), '', key({ home: true }))).toEqual(
      at('abc', 0),
    );
    expect(editText(at('abc', 1), 'e', key({ ctrl: true }))).toEqual(
      at('abc', 3),
    );
    expect(editText(at('abc', 1), 'a', key({ ctrl: true }))).toEqual(
      at('abc', 0),
    );
  });

  it('clears the line with ctrl+u', () => {
    expect(editText(at('abc'), 'u', key({ ctrl: true }))).toEqual(at(''));
  });

  it('turns pasted newlines into spaces', () => {
    expect(editText(at(''), 'a\nb', NO_KEY)).toEqual(at('a b'));
  });

  it('returns undefined for keys it does not handle', () => {
    expect(editText(at('a'), '', key({ tab: true }))).toBeUndefined();
    expect(editText(at('a'), '', key({ upArrow: true }))).toBeUndefined();
    expect(editText(at('a'), '', key({ escape: true }))).toBeUndefined();
    expect(editText(at('a'), '', key({ return: true }))).toBeUndefined();
  });
});

describe('wrapText', () => {
  it('wraps at word boundaries', () => {
    expect(wrapText('Rain all day in the harbour', 10)).toEqual([
      'Rain all ',
      'day in the ',
      'harbour',
    ]);
  });

  it('breaks words longer than the width', () => {
    expect(wrapText('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
  });

  it('keeps one empty line for empty text', () => {
    expect(wrapText('', 10)).toEqual(['']);
  });
});
