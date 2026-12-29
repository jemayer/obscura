import {
  isAlias,
  isMap,
  isNode,
  isScalar,
  isSeq,
  parseDocument,
  type Document,
} from 'yaml';
import { parseContentDate, parsePhotoDate } from './dates.js';
import {
  readMeasurement,
  readShutterSpeed,
  type NumberField,
} from './measurements.js';
import type { Message } from './messages.js';

/**
 * What a sidecar says (ADR-023). The build and the sidecar editor both read
 * sidecars through this module; nothing else interprets their YAML values.
 */

/** Names and free text: exactly as typed, `007` and `1.10` included. */
type AsTypedField =
  'title' | 'location' | 'caption' | 'photographer' | 'camera' | 'license';

/** Text, but a plain number is a measurement: `50.0` reads as "50". */
type MeasuredTextField = 'lens' | 'shutter_speed';

export type SidecarTextField = AsTypedField | MeasuredTextField;
export type SidecarField = SidecarTextField | NumberField | 'tags' | 'date';

/** A value of the wrong kind, such as a list as title. */
export interface UnreadableValue {
  readonly field: SidecarField;
  /** As written, on one line. */
  readonly value: string;
}

export interface SidecarValues {
  /** Empty when not given; so are location and caption. */
  readonly title: string;
  readonly location: string;
  readonly caption: string;
  /** Without those that can't be read, see `unreadable`. */
  readonly tags: readonly string[];
  readonly photographer?: string;
  readonly camera?: string;
  readonly lens?: string;
  readonly license?: string;
  readonly shutter_speed?: string;
  readonly date?: Date;
  readonly focal_length?: number;
  readonly aperture?: number;
  readonly iso?: number;
  readonly gps_lat?: number;
  readonly gps_lon?: number;
  readonly listed: boolean | 'invalid';
  /** `listed` as YAML reads it, for the message about an invalid one. */
  readonly listedValue: unknown;
  /** Never dropped silently: the build warns, the editor keeps off them. */
  readonly unreadable: readonly UnreadableValue[];
}

/**
 * `listed` in a sidecar or galleries.yaml: absent means listed, a boolean is
 * read as it is; anything else (empty `listed:`, which YAML reads as null,
 * `"false"`, `no`, which YAML 1.2 reads as text, a number) is `'invalid'`.
 */
export function parseListed(value: unknown): boolean | 'invalid' {
  if (value === undefined) return true;
  if (typeof value === 'boolean') return value;
  return 'invalid';
}

/** How much of an unreadable value a message quotes. */
const QUOTE_LENGTH = 60;

function quote(content: string, nodes: readonly unknown[]): string {
  const text = nodes
    .map((node) =>
      isNode(node) && node.range
        ? content.slice(node.range[0], node.range[1])
        : '',
    )
    .map((part) => part.replace(/\s+/gu, ' ').trim())
    .join(', ');
  return text.length > QUOTE_LENGTH
    ? `${text.slice(0, QUOTE_LENGTH - 1)}…`
    : text;
}

/**
 * A scalar's text; '' for null, undefined for a list or a mapping. YAML
 * respells the numbers it reads (007 → 7), so those come from the source.
 */
function typedText(node: unknown): string | undefined {
  if (node === undefined || node === null) return '';
  if (!isScalar(node)) return undefined;
  const { value, source } = node;
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return source ?? String(value);
  }
  return undefined;
}

/**
 * Reads a sidecar. Undefined when it is empty; throws on a YAML error and
 * when the file isn't a list of fields.
 */
export function parseSidecar(content: string): SidecarValues | undefined {
  const doc: Document = parseDocument(content);
  const [error] = doc.errors;
  if (error) throw error;
  const root = doc.contents;
  if (root === null || (isScalar(root) && root.value === null)) {
    return undefined;
  }
  if (!isMap(root)) {
    throw new Error('No fields found, expected lines like "title: …"');
  }

  const resolve = (node: unknown): unknown =>
    isAlias(node) ? node.resolve(doc) : node;
  const unreadable: UnreadableValue[] = [];
  const report = (field: SidecarField, nodes: readonly unknown[]): void => {
    unreadable.push({ field, value: quote(content, nodes) });
  };

  const text = (field: AsTypedField): string => {
    const node = root.get(field, true);
    const typed = typedText(resolve(node));
    if (typed === undefined) report(field, [node]);
    return typed ?? '';
  };
  const measuredText = (field: MeasuredTextField): string => {
    const node = root.get(field, true);
    const resolved = resolve(node);
    if (isScalar(resolved) && typeof resolved.value === 'number') {
      return String(resolved.value);
    }
    const typed = typedText(resolved);
    if (typed === undefined) report(field, [node]);
    return typed ?? '';
  };
  const number = (field: NumberField): number | undefined => {
    const node = root.get(field, true);
    const resolved = resolve(node);
    const typed = typedText(resolved);
    if (typed?.trim() === '') return undefined;
    const value =
      isScalar(resolved) && typeof resolved.value === 'number'
        ? resolved.value
        : typed;
    // .nan and .inf: Obscura 0.6.1 and older generated them from broken EXIF
    if (typeof value === 'number' && !Number.isFinite(value)) return undefined;
    const measured =
      value === undefined ? undefined : readMeasurement(field, value);
    if (measured === undefined) report(field, [node]);
    return measured;
  };
  const tagList = (): readonly string[] => {
    const node = root.get('tags', true);
    const list = resolve(node);
    if (!isSeq(list)) {
      if (typedText(list)?.trim() !== '') report('tags', [node]);
      return [];
    }
    const tags: string[] = [];
    const bad: unknown[] = [];
    for (const item of list.items) {
      const tag = typedText(resolve(item));
      if (tag === undefined) bad.push(item);
      else if (tag.trim() !== '') tags.push(tag);
    }
    if (bad.length > 0) report('tags', bad);
    return tags;
  };

  const raw = doc.toJS() as Readonly<Record<string, unknown>>;
  const optional = {
    photographer: text('photographer'),
    camera: text('camera'),
    lens: measuredText('lens'),
    license: text('license'),
    shutter_speed: readShutterSpeed(measuredText('shutter_speed')),
  };
  const numbers = {
    focal_length: number('focal_length'),
    aperture: number('aperture'),
    iso: number('iso'),
    gps_lat: number('gps_lat'),
    gps_lon: number('gps_lon'),
  };
  const date = parsePhotoDate(raw['date']);
  const dateNode = root.get('date', true);
  if (
    typedText(resolve(dateNode))?.trim() !== '' &&
    parseContentDate(raw['date']) === undefined
  ) {
    report('date', [dateNode]);
  }

  return {
    title: text('title'),
    location: text('location'),
    caption: text('caption'),
    tags: tagList(),
    ...given(optional, (value) => value.trim() !== ''),
    ...given(numbers, (value) => value !== undefined),
    ...(date === undefined ? {} : { date }),
    listed: parseListed(raw['listed']),
    listedValue: raw['listed'],
    unreadable,
  };
}

/** Only the entries that hold a value. */
function given<K extends string, V>(
  values: Readonly<Record<K, V>>,
  isGiven: (value: V) => boolean,
): { readonly [P in K]?: Exclude<V, undefined> } {
  const result: { [P in K]?: Exclude<V, undefined> } = {};
  for (const key in values) {
    const value = values[key];
    if (isGiven(value)) result[key] = value as Exclude<V, undefined>;
  }
  return result;
}

const NUMBER_EXAMPLES: Readonly<Record<NumberField, string>> = {
  focal_length: '50',
  aperture: '2.8',
  iso: '200',
  gps_lat: '52.52',
  gps_lon: '13.4',
};

function isNumberField(field: SidecarField): field is NumberField {
  return field in NUMBER_EXAMPLES;
}

function howToWrite(field: SidecarField): string {
  if (field === 'tags') {
    return 'Write tags as a list, one per line: "- street". A tag with a colon needs double quotes.';
  }
  if (field === 'date') {
    return 'Write the date as YYYY-MM-DD, for example date: 2024-06-15.';
  }
  return isNumberField(field)
    ? `Write a number, for example ${field}: ${NUMBER_EXAMPLES[field]}.`
    : 'Write plain text, in double quotes if it has a colon or a bracket.';
}

/** What the build and `npm run validate` say about an unreadable value. */
export function unreadableValueWarning(
  sidecarPath: string,
  { field, value }: UnreadableValue,
): Message {
  return {
    kind: 'warning',
    text: `${sidecarPath}: ${field} "${value}" can't be read.`,
    details: [howToWrite(field)],
  };
}
