import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { isMap, isNode, isScalar, isSeq, parseDocument, type Pair } from 'yaml';
import type { Message } from './messages.js';

/**
 * Changes below site/config/ (obscura-qtes, ADR-022). `allow_config_edits`
 * in site.yaml is the one switch that protects the configuration: every tool
 * that creates, changes or deletes anything there goes through this module.
 */

/** on: tools may change site/config/; off or unreadable: they may not. */
export type ConfigEditsSetting = 'on' | 'off' | 'unreadable';

/**
 * The switch from the whole parsed site.yaml. An empty file or a missing key
 * leaves edits on; only `false` turns them off; anything else, and a file
 * that isn't a mapping, is unreadable and turns them off too: unlike
 * `listed`, a typo must never allow writes.
 */
export function parseAllowConfigEdits(siteYaml: unknown): ConfigEditsSetting {
  if (siteYaml === null || siteYaml === undefined) return 'on';
  if (typeof siteYaml !== 'object' || Array.isArray(siteYaml)) {
    return 'unreadable';
  }
  if (!('allow_config_edits' in siteYaml)) return 'on';
  const value: unknown = siteYaml.allow_config_edits;
  if (value === true) return 'on';
  if (value === false) return 'off';
  return 'unreadable';
}

/**
 * What the warning quotes: allow_config_edits as written, or the whole
 * site.yaml when it isn't a mapping.
 */
export function allowConfigEditsValue(siteYaml: unknown): unknown {
  if (
    typeof siteYaml === 'object' &&
    siteYaml !== null &&
    !Array.isArray(siteYaml) &&
    'allow_config_edits' in siteYaml
  ) {
    return siteYaml.allow_config_edits;
  }
  return siteYaml;
}

/** site.yaml's allow_config_edits isn't true or false; `value` as quoted. */
export function allowConfigEditsWarning(value: string): Message {
  return {
    kind: 'warning',
    text: `site/config/site.yaml: allow_config_edits "${value}" counts as false.`,
    details: ['Configuration changes are off. Write true to allow them.'],
  };
}

/** How many backups of each config file `.backups/` keeps. */
export const BACKUP_KEEP = 7;

function stamp(date: Date): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  return (
    String(date.getFullYear()) +
    two(date.getMonth() + 1) +
    two(date.getDate()) +
    '-' +
    two(date.getHours()) +
    two(date.getMinutes()) +
    two(date.getSeconds())
  );
}

/**
 * Copies a config file to `.backups/<name>-YYYYMMDD-HHMMSS.yaml` next to it
 * (local time), then keeps only the newest BACKUP_KEEP backups of that
 * file. Other files in `.backups/` are never touched. Rejects when the copy
 * fails; resolves true when only an old backup couldn't be deleted, which
 * is no reason to stop the change.
 */
async function backupConfigFile(filePath: string, now: Date): Promise<boolean> {
  const dir = resolve(dirname(filePath), '.backups');
  const name = basename(filePath, '.yaml');
  await mkdir(dir, { recursive: true });
  await copyFile(filePath, resolve(dir, `${name}-${stamp(now)}.yaml`));

  const pattern = new RegExp(
    `^${escapeRegExp(name)}-\\d{8}-\\d{6}\\.yaml$`,
    'u',
  );
  try {
    const old = (await readdir(dir))
      .filter((n) => pattern.test(n))
      .sort()
      .reverse()
      .slice(BACKUP_KEEP);
    const deleted = await Promise.allSettled(
      old.map((n) => rm(resolve(dir, n))),
    );
    return deleted.some((d) => d.status === 'rejected');
  } catch {
    return true;
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

/** Where a node's text starts and ends in the source. */
function span(node: unknown): readonly [number, number] | undefined {
  if (!isNode(node) || !node.range) return undefined;
  return [node.range[0], node.range[1]];
}

function lineStart(text: string, pos: number): number {
  return text.lastIndexOf('\n', pos - 1) + 1;
}

/** The position before the line break that ends the line at `pos`. */
function lineEnd(text: string, pos: number): number {
  const lf = text.indexOf('\n', pos);
  if (lf === -1) return text.length;
  return text[lf - 1] === '\r' ? lf - 1 : lf;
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
  const key = span(pair.key);
  const colon = text.indexOf(':', key ? key[1] : 0);
  return colon + 1;
}

/**
 * The new text of galleries.yaml with the first entry of `slug` unlisted
 * (`listed: false`) or listed (the key removed). Only that key's text
 * changes: every other byte, comments and formatting included, stays.
 */
function editListed(text: string, slug: string, listed: boolean): string {
  const doc = parseDocument(text);
  const list = doc.get('galleries', true);
  if (!isSeq(list)) throw new Error('galleries.yaml has no galleries list');
  const item = list.items.find(
    (node) => isMap(node) && node.get('slug') === slug,
  );
  if (!isMap(item)) throw new Error(`no gallery "${slug}" in galleries.yaml`);
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const pairs = item.items;
  const index = pairs.findIndex(
    (p) => isScalar(p.key) && p.key.value === 'listed',
  );
  const pair = pairs[index];
  const splice = (from: number, to: number, insert: string): string =>
    text.slice(0, from) + insert + text.slice(to);

  if (!listed) {
    if (pair) {
      const value = span(pair.value);
      if (value && value[1] > value[0])
        return splice(value[0], value[1], 'false');
      const at = pairEnd(text, pair);
      return splice(at, at, ' false');
    }
    const last = pairs.at(-1);
    const first = span(pairs[0]?.key);
    if (!last || !first) throw new Error(`gallery "${slug}" has no settings`);
    if (item.flow) {
      const at = pairEnd(text, last);
      return splice(at, at, ', listed: false');
    }
    const indent = ' '.repeat(first[0] - lineStart(text, first[0]));
    const at = lineEnd(text, pairEnd(text, last));
    return splice(at, at, `${nl}${indent}listed: false`);
  }

  if (!pair) return text;
  const key = span(pair.key);
  if (!key) return text;
  const next = span(pairs[index + 1]?.key);
  if (index === 0) {
    // The first key shares its line with "- " (or "{"): keep that.
    if (!next) throw new Error(`gallery "${slug}" has no settings`);
    return splice(key[0], next[0], '');
  }
  const previous = pairs[index - 1];
  if (item.flow && previous) {
    return splice(pairEnd(text, previous), pairEnd(text, pair), '');
  }
  const from = lineStart(text, key[0]);
  const end = lineEnd(text, pairEnd(text, pair));
  const to = text.startsWith('\r\n', end)
    ? end + 2
    : text.startsWith('\n', end)
      ? end + 1
      : end;
  return splice(from, to, '');
}

/**
 * Unlists (`listed: false`) or lists (key removed) the first gallery entry
 * with this slug. Only the text of that key changes; the result is checked
 * before it is written, so the file is never left with anything else
 * changed. Not exported, like backupConfigFile: other modules only get in
 * through createGalleryToggle, which checks allow_config_edits (ADR-022).
 */
async function setGalleryListed(
  galleriesPath: string,
  slug: string,
  listed: boolean,
): Promise<void> {
  const text = await readFile(galleriesPath, 'utf-8');
  const next = editListed(text, slug, listed);
  if (next === text) return;

  // Safety net: the new file must say exactly what the old one said, apart
  // from this one gallery's listed.
  const expected = parseDocument(text).toJS() as {
    galleries: Record<string, unknown>[];
  };
  const target = expected.galleries.find((g) => g['slug'] === slug);
  if (target) {
    if (listed) delete target['listed'];
    else target['listed'] = false;
  }
  const written = parseDocument(next);
  if (
    written.errors.length > 0 ||
    !isDeepStrictEqual(written.toJS(), expected)
  ) {
    throw new Error(
      `could not change gallery "${slug}" safely; set listed in galleries.yaml by hand`,
    );
  }
  await writeFile(galleriesPath, next, 'utf-8');
}

/** What a change did besides writing galleries.yaml. */
export interface GalleryToggleResult {
  /** This change made the session's backup. */
  readonly backedUp: boolean;
  /** Older backups beyond the newest BACKUP_KEEP couldn't be deleted. */
  readonly oldBackupsLeft: boolean;
}

/** What both editors say after a gallery was unlisted or listed. */
export function galleryToggledText(
  title: string,
  listed: boolean,
  { backedUp, oldBackupsLeft }: GalleryToggleResult,
): string {
  return [
    listed
      ? `Listed ${title} again.`
      : `Unlisted ${title}: no longer on the gallery overview.`,
    ...(backedUp
      ? ['Original galleries.yaml backed up to site/config/.backups/']
      : []),
    ...(oldBackupsLeft ? ['Older backups there could not be deleted.'] : []),
  ].join('\n');
}

/** Hiding and showing galleries from the sidecar editor, with the guard. */
export interface GalleryToggle {
  /** Status text why h can't toggle; undefined when it can. */
  readonly blocked: string | undefined;
  /**
   * Backs galleries.yaml up once per session, then writes. Rejects when
   * blocked, and when the backup can't be made.
   */
  readonly setListed: (
    slug: string,
    listed: boolean,
  ) => Promise<GalleryToggleResult>;
}

const OFF_TEXT =
  'Changing galleries.yaml is turned off (allow_config_edits in site.yaml).';
function unreadableText(value: string): string {
  return `allow_config_edits in site.yaml is "${value}": configuration changes are off.`;
}
const NO_LIST_TEXT = 'galleries.yaml has no galleries list to change.';

export function createGalleryToggle(options: {
  readonly projectDir: string;
  readonly setting: ConfigEditsSetting;
  /** allow_config_edits as written, quoted when it is unreadable. */
  readonly settingValue?: string;
  readonly hasGalleryList: boolean;
  readonly now?: () => Date;
}): GalleryToggle {
  const {
    projectDir,
    setting,
    settingValue = '',
    hasGalleryList,
    now = () => new Date(),
  } = options;
  const unreadable = unreadableText(settingValue);
  const blocked =
    setting === 'off'
      ? OFF_TEXT
      : setting === 'unreadable'
        ? unreadable
        : hasGalleryList
          ? undefined
          : NO_LIST_TEXT;
  const path = resolve(projectDir, 'site', 'config', 'galleries.yaml');
  let backedUp = false;
  return {
    blocked,
    setListed: async (slug, listed) => {
      // The guard: nothing below site/config/ is written while blocked.
      if (blocked !== undefined) throw new Error(blocked);
      const first = !backedUp;
      let oldBackupsLeft = false;
      if (first) {
        oldBackupsLeft = await backupConfigFile(path, now());
        backedUp = true;
      }
      await setGalleryListed(path, slug, listed);
      return { backedUp: first, oldBackupsLeft };
    },
  };
}
