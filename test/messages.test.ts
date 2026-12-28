import { describe, expect, it } from 'vitest';
import {
  MessageLayout,
  renderMessage,
  type LayoutLine,
  type Message,
  valueText,
} from '../src/messages.js';

const texts = (lines: readonly LayoutLine[]): string[] =>
  lines.map((l) => l.text);

const warning = (text: string): Message => ({ kind: 'warning', text });
const notice = (text: string): Message => ({ kind: 'notice', text });

describe('renderMessage', () => {
  it('puts ⚠ before a warning and indents its details by two spaces', () => {
    expect(
      renderMessage({ kind: 'warning', text: 'A', details: ['b', 'c'] }),
    ).toBe('⚠ A\n  b\n  c');
  });

  it('uses ℹ for a notice, → for a status line, ✗ for an error', () => {
    expect(renderMessage(notice('A'))).toBe('ℹ A');
    expect(renderMessage({ kind: 'status', text: 'A' })).toBe('→ A');
    expect(
      renderMessage({ kind: 'error', text: 'A', details: ['Caused by: b'] }),
    ).toBe('✗ A\n  Caused by: b');
  });

  it('renders a message without details as one line', () => {
    expect(renderMessage(warning('A'))).toBe('⚠ A');
    expect(renderMessage({ kind: 'warning', text: 'A', details: [] })).toBe(
      '⚠ A',
    );
  });
});

describe('MessageLayout', () => {
  it('sets a warning apart with an empty line before and after', () => {
    const lines = new MessageLayout().lines(warning('A'));
    expect(texts(lines)).toEqual(['', '⚠ A', '']);
    expect(lines.every((l) => l.kind === 'warning')).toBe(true);
  });

  it('never puts two empty lines between warnings', () => {
    const layout = new MessageLayout();
    expect([
      ...texts(layout.lines(warning('1'))),
      ...texts(layout.lines(warning('2'))),
    ]).toEqual(['', '⚠ 1', '', '⚠ 2', '']);
  });

  it('adds no empty line before a warning after an empty line', () => {
    const layout = new MessageLayout();
    layout.other('Header…\n');
    expect(texts(layout.lines(warning('A')))).toEqual(['⚠ A', '']);
  });

  it('puts one empty line before consecutive notices, none between', () => {
    const layout = new MessageLayout();
    expect(texts(layout.lines({ kind: 'status', text: 'S' }))).toEqual(['→ S']);
    expect(texts(layout.lines(notice('n1')))).toEqual(['', 'ℹ n1']);
    expect(texts(layout.lines(notice('n2')))).toEqual(['ℹ n2']);
  });

  it('puts an empty line before an error, none after', () => {
    const layout = new MessageLayout();
    expect(texts(layout.lines({ kind: 'error', text: 'E' }))).toEqual([
      '',
      '✗ E',
    ]);
  });

  it('gives a gap only when the last line was not empty', () => {
    const layout = new MessageLayout();
    layout.lines(warning('A'));
    expect(layout.gap()).toEqual([]);
    layout.lines(notice('n'));
    expect(layout.gap()).toEqual([{ text: '', kind: 'status' }]);
  });
});

describe('valueText', () => {
  it('quotes YAML values the way they were written', () => {
    expect(valueText(null)).toBe('');
    expect(valueText(undefined)).toBe('');
    expect(valueText('no')).toBe('no');
    expect(valueText(0)).toBe('0');
    expect(valueText(true)).toBe('true');
    expect(valueText(['a', 'b'])).toBe('["a","b"]');
  });
});
