import {
  isMap,
  isNode,
  isScalar,
  parseDocument,
  stringify,
  type Pair,
  type YAMLMap,
} from 'yaml';

/**
 * Changes one key of a YAML file as text (ADR-022, ADR-023): every other
 * byte stays, comments, spelling and line endings included. Works on text
 * only and never touches a file. Callers check the result before writing it
 * (`onlyKeysChanged`): YAML has more forms than this module knows.
 */

export type YamlValue = string | boolean | readonly string[];

/** Where a node's text starts and ends in the source. */
function span(node: unknown): readonly [number, number] | undefined {
  if (!isNode(node) || !node.range) return undefined;
  return [node.range[0], node.range[1]];
}

/** Without a byte order mark, which isn't indentation. */
function lineStart(text: string, pos: number): number {
  const start = text.lastIndexOf('\n', pos - 1) + 1;
  return text[start] === '\uFEFF' ? start + 1 : start;
}

/** The position before the line break that ends the line at `pos`. */
function lineEnd(text: string, pos: number): number {
  const lf = text.indexOf('\n', pos);
  if (lf === -1) return text.length;
  return text[lf - 1] === '\r' ? lf - 1 : lf;
}

/** The position after the line break that ends the line at `pos`. */
function nextLine(text: string, pos: number): number {
  const lf = text.indexOf('\n', pos);
  return lf === -1 ? text.length : lf + 1;
}

/** The position after the colon that follows a pair's key. */
function afterColon(text: string, pair: Pair): number {
  return text.indexOf(':', span(pair.key)?.[1] ?? 0) + 1;
}

/** End of a pair's text: its value, or the colon after its key. */
function pairEnd(text: string, pair: Pair): number {
  const value = span(pair.value);
  if (value && value[1] > value[0]) {
    // A block scalar's range takes in its final line break.
    let end = value[1];
    while (end > value[0] && (text[end - 1] === '\n' || text[end - 1] === '\r'))
      end--;
    return end;
  }
  return afterColon(text, pair);
}

function splice(text: string, from: number, to: number, insert: string) {
  return text.slice(0, from) + insert + text.slice(to);
}

function indexOfKey(map: YAMLMap, key: string): number {
  return map.items.findIndex((p) => isScalar(p.key) && p.key.value === key);
}

/** `key: value` as YAML, without the final line break. */
function render(
  key: string,
  value: YamlValue,
  style: { readonly flow: boolean; readonly oneLine: boolean },
): string {
  const yaml = stringify(
    { [key]: value },
    {
      lineWidth: 0,
      blockQuote: !style.oneLine,
      ...(style.flow ? { collectionStyle: 'flow' as const } : {}),
    },
  ).replace(/\n$/u, '');
  return style.flow ? yaml.replace(/^\{ /u, '').replace(/ \}$/u, '') : yaml;
}

/**
 * The text with `key` set to `value`. `map` is a mapping of `text`; null when
 * `text` has none yet (empty, or only comments). A new key goes last.
 */
export function setKey(
  text: string,
  map: YAMLMap | null,
  key: string,
  value: YamlValue,
): string {
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  if (!map) {
    const start = text === '' || text.endsWith('\n') ? text : text + nl;
    const yaml = render(key, value, { flow: false, oneLine: false });
    return start + yaml.replaceAll('\n', nl) + nl;
  }

  const flow = map.flow === true;
  const first = span(map.items[0]?.key);
  const indent =
    first && !flow ? ' '.repeat(first[0] - lineStart(text, first[0])) : '';
  const rendered = (oneLine: boolean): string =>
    render(key, value, { flow, oneLine }).replaceAll('\n', nl + indent);

  const pair = map.items[indexOfKey(map, key)];
  if (!pair) {
    const last = map.items.at(-1);
    if (!last) {
      const start = span(map)?.[0] ?? 0;
      return splice(text, start + 1, start + 1, rendered(true));
    }
    const end = pairEnd(text, last);
    if (flow) return splice(text, end, end, `, ${rendered(true)}`);
    const at = lineEnd(text, end);
    return splice(text, at, at, nl + indent + rendered(false));
  }

  const end = pairEnd(text, pair);
  // A comment after the value must not become part of a block text.
  const followed = text.slice(end, lineEnd(text, end)).trim() !== '';
  const next = rendered(flow || followed).slice(key.length + 1);
  const colon = afterColon(text, pair);
  const start = span(pair.value)?.[0] ?? colon;
  const ownLine = end > colon && start > lineEnd(text, colon);
  // Comments between the key and a value on its own line stay.
  const commented = ownLine && text.slice(colon, start).trim() !== '';
  if (next.startsWith(nl)) {
    // Items below the key: a comment after the key stays where it is.
    if (commented) {
      return splice(text, lineStart(text, start), end, next.slice(nl.length));
    }
    return splice(text, colon, end, next);
  }
  return end > colon && (!ownLine || commented)
    ? splice(text, start, end, next.trimStart())
    : splice(text, colon, end, next);
}

/** The text without `key`; unchanged when it isn't there. */
export function removeKey(text: string, map: YAMLMap, key: string): string {
  const index = indexOfKey(map, key);
  const pair = map.items[index];
  const start = span(pair?.key)?.[0];
  if (!pair || start === undefined) return text;
  const end = pairEnd(text, pair);
  const next = span(map.items[index + 1]?.key);
  const previous = map.items[index - 1];

  if (map.flow) {
    if (previous) return splice(text, pairEnd(text, previous), end, '');
    return splice(text, start, next ? next[0] : end, '');
  }
  const line = lineStart(text, start);
  if (text.slice(line, start).trim() !== '') {
    // The first key of a list item shares its line with "- ": keep that.
    if (!next) throw new Error(`${key} is the only setting of its entry`);
    return splice(text, start, next[0], '');
  }
  return splice(text, line, nextLine(text, end), '');
}

/** The text of every top-level key except `keys`; undefined if unreadable. */
function otherKeys(
  text: string,
  keys: readonly string[],
): readonly string[] | undefined {
  const doc = parseDocument(text);
  if (doc.errors.length > 0) return undefined;
  if (!isMap(doc.contents)) return [];
  return doc.contents.items
    .filter((p) => !(isScalar(p.key) && keys.includes(String(p.key.value))))
    .map((p) => text.slice(span(p.key)?.[0] ?? 0, pairEnd(text, p)));
}

/**
 * Whether `after` is readable and differs from `before` in no other
 * top-level key than `keys`. Compares the text: `007` and `7` are the same
 * number, but not what the user typed.
 */
export function onlyKeysChanged(
  before: string,
  after: string,
  keys: readonly string[],
): boolean {
  const old = otherKeys(before, keys);
  const now = otherKeys(after, keys);
  if (!old || !now) return false;
  return old.length === now.length && old.every((t, i) => t === now[i]);
}
