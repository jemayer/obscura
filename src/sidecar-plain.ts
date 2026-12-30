import { basename } from 'node:path';
import * as p from '@clack/prompts';
import { buildContextLine } from './sidecar-edit.js';
import {
  FILTER_LABELS,
  SIDECAR_FILTERS,
  matchesFilter,
  type SidecarFilter,
} from './sidecar-filters.js';
import { sortTargets, type SidecarSort } from './sidecar-sort.js';
import {
  blockedFields,
  blockedHint,
  blockedText,
  createSession,
  discardPending,
  fieldValues,
  hasNetChanges,
  photographerFallback,
  saveEdits,
  setPending,
  undoLast,
  type SessionState,
} from './sidecar-session.js';
import { errorText } from './messages.js';
import { slugify, slugifyLocation, slugifyTag } from './slugs.js';
import {
  canonicalSpelling,
  parseTagInput,
  poolsFromTargets,
  rankSuggestions,
  type Slugify,
  type Suggestion,
} from './suggestions.js';
import {
  fitImage,
  halfBlockLines,
  loadPreviewImage,
} from './terminal/image.js';
import {
  galleryChanges,
  listedBySlug,
  type EditorResult,
  type SaveFailure,
  type SidecarAppProps,
} from './tui/sidecar-app.js';
import {
  KNOWN_LICENSE_TYPES,
  LICENSE_LABELS,
  type GalleryEntry,
} from './types.js';
import { galleryToggledText, type GalleryToggle } from './config-edit.js';

/**
 * Step-by-step sidecar editor for small or basic terminals and `--plain`:
 * one prompt at a time, but free to go back and forth between photos.
 */

export type PlainAction =
  | 'title'
  | 'location'
  | 'caption'
  | 'tags'
  | 'photographer'
  | 'license'
  | 'listed'
  | 'next'
  | 'previous'
  | 'jump'
  | 'undo'
  | 'quit';

export interface PlainMenuOption {
  readonly value: PlainAction;
  readonly label: string;
  readonly hint?: string;
}

const show = (text: string): string => (text === '' ? '—' : text);

/** The per-photo menu; `order` lists the photos in view, `cursor` the current one. */
export function plainMenuOptions(
  state: SessionState,
  order: readonly number[],
  cursor: number,
  defaultPhotographer?: string,
): readonly PlainMenuOption[] {
  const index = order[cursor];
  const values = index !== undefined ? fieldValues(state, index) : undefined;
  const blocked: ReadonlySet<string> =
    index !== undefined ? blockedFields(state, index) : new Set();
  const hint = (field: PlainAction, text: string): string =>
    blocked.has(field) ? blockedHint(text) : show(text);
  const options: PlainMenuOption[] = [];
  if (values) {
    options.push(
      {
        value: 'title',
        label: 'Edit title',
        hint: hint('title', values.title),
      },
      {
        value: 'location',
        label: 'Edit location',
        hint: hint('location', values.location),
      },
      {
        value: 'caption',
        label: 'Edit caption',
        hint: hint('caption', values.caption),
      },
      {
        value: 'tags',
        label: 'Edit tags',
        hint: hint('tags', values.tags.join(', ')),
      },
      {
        value: 'photographer',
        label: 'Edit photographer',
        hint: hint(
          'photographer',
          values.photographer ||
            (blocked.has('photographer')
              ? ''
              : photographerFallback(defaultPhotographer)),
        ),
      },
      {
        value: 'license',
        label: 'Edit license',
        hint: blocked.has('license')
          ? blockedHint('')
          : (values.license ?? 'site default'),
      },
      values.listed
        ? { value: 'listed', label: 'Hide photo', hint: 'listed' }
        : { value: 'listed', label: 'Show photo', hint: 'hidden' },
    );
  }
  if (cursor < order.length - 1) {
    options.push({ value: 'next', label: 'Next photo' });
  }
  if (cursor > 0) options.push({ value: 'previous', label: 'Previous photo' });
  options.push({ value: 'jump', label: 'Jump to photo…' });
  if (state.undo.length > 0) {
    options.push({ value: 'undo', label: 'Undo last change' });
  }
  options.push({ value: 'quit', label: 'Quit' });
  return options;
}

/** Options for a prompt with suggestions: what was typed, then matches. */
export function suggestionOptions(
  pool: readonly Suggestion[],
  input: string,
  slug: Slugify,
  /** Label of the choice that clears the field. */
  none: string,
): readonly { readonly value: string; readonly label: string }[] {
  const typed = input.trim();
  const matches = rankSuggestions(pool, typed, slug, { limit: 8 });
  const listed = matches.map((s) => ({
    value: s.value,
    label: `${s.value} (${String(s.count)})`,
  }));
  if (typed === '') return [{ value: '', label: none }, ...listed];
  if (matches.some((s) => s.value === typed)) {
    return matches
      .filter((s) => s.value === typed)
      .map((s) => ({
        value: s.value,
        label: `${s.value} (${String(s.count)})`,
      }))
      .concat(listed.filter((o) => o.value !== typed));
  }
  return [{ value: typed, label: `Use “${typed}”` }, ...listed];
}

/** Saves one photo's edits; a write error is returned, not thrown. */
export async function savePhoto(
  state: SessionState,
  index: number,
  edits: Parameters<typeof setPending>[2],
  write: SidecarAppProps['write'],
): Promise<{ readonly state: SessionState; readonly failure?: SaveFailure }> {
  try {
    return {
      state: await saveEdits(setPending(state, index, edits), index, write),
    };
  } catch (error: unknown) {
    return {
      state: discardPending(state, index),
      failure: {
        filename: state.targets[index]?.filename ?? '',
        message: errorText(error),
      },
    };
  }
}

/** The photos the filter leaves, in the chosen order. */
export function plainOrder(
  state: SessionState,
  filter: SidecarFilter,
  sort: SidecarSort,
): readonly number[] {
  return sortTargets(
    state.targets,
    state.targets.flatMap((_, i) =>
      matchesFilter(fieldValues(state, i), filter) ? [i] : [],
    ),
    sort,
  );
}

/** The "Which photos?" choices, each with how many photos it leaves. */
export function filterOptions(
  state: SessionState,
): readonly { readonly value: SidecarFilter; readonly label: string }[] {
  return SIDECAR_FILTERS.map((filter) => {
    const count = state.targets.filter((_, i) =>
      matchesFilter(fieldValues(state, i), filter),
    ).length;
    const label = FILTER_LABELS[filter];
    return {
      value: filter,
      label: `${label.charAt(0).toUpperCase()}${label.slice(1)} (${String(count)})`,
    };
  });
}

async function showPreview(
  photoPath: string,
  preview: SidecarAppProps['preview'],
): Promise<void> {
  if (preview === 'none') return;
  try {
    const size = await loadPreviewImage(photoPath, 64);
    const cols = Math.min(process.stdout.columns || 80, 80);
    const box = fitImage(size.width, size.height, { cols, rows: 20 }, 2);
    const depth = preview === '256' ? '256' : 'truecolor';
    console.log((await halfBlockLines(photoPath, box, depth)).join('\n'));
  } catch (error: unknown) {
    const msg = errorText(error);
    p.log.warn(`No preview: ${msg}`);
  }
}

function photos(n: number): string {
  return `${String(n)} ${n === 1 ? 'photo' : 'photos'}`;
}

/**
 * The gallery question: each gallery (unlisted ones marked), all galleries,
 * and "Hide or show a gallery…" (obscura-qtes). That one stays when changes
 * are blocked, so that choosing it can say why, as h does (obscura-voyc).
 */
export function galleryQuestionOptions(
  galleries: readonly GalleryEntry[],
  counts: ReadonlyMap<string, number>,
  total: number,
  toggle: GalleryToggle | undefined,
): { value: string; label: string; hint?: string }[] {
  return [
    ...galleries.map((g) => {
      const count = photos(counts.get(g.slug) ?? 0);
      return {
        value: g.slug,
        label: g.title,
        hint: g.listed ? count : `⊘ unlisted · ${count}`,
      };
    }),
    { value: '*', label: 'All galleries', hint: photos(total) },
    ...(toggle
      ? [
          {
            value: '#toggle',
            label: 'Hide or show a gallery…',
            ...(toggle.blocked === undefined ? {} : { hint: 'not available' }),
          },
        ]
      : []),
  ];
}

/** Which gallery to hide or show, each with its state. */
export function toggleQuestionOptions(
  galleries: readonly GalleryEntry[],
  counts: ReadonlyMap<string, number>,
): { value: string; label: string; hint: string }[] {
  return galleries.map((g) => ({
    value: g.slug,
    label: g.title,
    hint: `${g.listed ? 'listed' : 'unlisted'} · ${photos(counts.get(g.slug) ?? 0)}`,
  }));
}

/** Runs the step-by-step editor; resolves with whether any sidecar changed. */
export async function runPlainEditor(
  props: Omit<SidecarAppProps, 'onExit' | 'cellRatio' | 'writeRaw'>,
): Promise<EditorResult> {
  const { galleries, preselected = [], loadTargets, allTargets, write } = props;
  p.intro('Obscura — sidecar editor (step by step)');

  const toggle = props.galleryToggle;
  let galleryList = galleries;
  const listedAtStart = listedBySlug(galleries);
  // Gallery changes are reported however the session ends (obscura-qtes).
  const result = (
    changed: boolean,
    failed: readonly SaveFailure[] = [],
  ): EditorResult => ({
    changed,
    failed,
    ...(toggle
      ? { galleries: galleryChanges(galleryList, listedAtStart) }
      : {}),
  });

  // Like the build: the text, then its details indented below it
  for (const warning of props.startupWarnings ?? []) {
    p.log.warn([warning.text, ...(warning.details ?? [])].join('\n'));
  }
  let slugs: readonly string[] = preselected;
  if (slugs.length === 0) {
    if (galleries.length === 1) slugs = galleries.map((g) => g.slug);
    else {
      const counts = new Map<string, number>();
      for (const t of allTargets) {
        counts.set(t.gallerySlug, (counts.get(t.gallerySlug) ?? 0) + 1);
      }
      for (;;) {
        const picked = await p.select({
          message: 'Which gallery?',
          options: galleryQuestionOptions(
            galleryList,
            counts,
            allTargets.length,
            toggle,
          ),
        });
        if (p.isCancel(picked)) {
          p.cancel('Cancelled.');
          return result(false);
        }
        if (picked === '#toggle' && toggle) {
          if (toggle.blocked !== undefined) {
            p.log.warn(toggle.blocked);
            continue;
          }
          const which = await p.select({
            message: 'Hide or show which gallery?',
            options: toggleQuestionOptions(galleryList, counts),
          });
          if (p.isCancel(which)) continue;
          const entry = galleryList.find((g) => g.slug === which);
          if (!entry) continue;
          const listed = !entry.listed;
          try {
            const toggled = await toggle.setListed(entry.slug, listed);
            galleryList = galleryList.map((g) =>
              g.slug === entry.slug ? { ...g, listed } : g,
            );
            p.log.success(galleryToggledText(entry.title, listed, toggled));
          } catch (error: unknown) {
            p.log.error(
              `Could not change galleries.yaml:\n${errorText(error)}`,
            );
          }
          continue;
        }
        slugs = picked === '*' ? galleryList.map((g) => g.slug) : [picked];
        break;
      }
    }
  }

  let state = createSession(await loadTargets(slugs));
  if (state.targets.length === 0) {
    p.outro('No photos found.');
    return result(false);
  }

  let filter = props.initialFilter;
  if (filter === 'all') {
    const picked = await p.select({
      message: 'Which photos?',
      options: [...filterOptions(state)],
    });
    if (p.isCancel(picked)) {
      p.cancel('Cancelled.');
      return result(false);
    }
    filter = picked;
  }
  const order = plainOrder(state, filter, props.initialSort ?? 'name');
  if (order.length === 0) {
    p.outro('No photos match that filter.');
    return result(false);
  }

  const pools = (): ReturnType<typeof poolsFromTargets> => {
    const saved = new Set(state.targets.map((t) => t.sidecarPath));
    return poolsFromTargets([
      ...allTargets.filter((t) => !saved.has(t.sidecarPath)),
      ...state.targets,
    ]);
  };

  const failures = new Map<string, SaveFailure>();
  let cursor = 0;
  let shown = -1;
  for (;;) {
    const index = order[cursor];
    const target = index !== undefined ? state.targets[index] : undefined;
    if (index === undefined || !target) break;
    if (shown !== index) {
      p.log.step(
        `Photo ${String(cursor + 1)} of ${String(order.length)} — ${target.filename}`,
      );
      await showPreview(target.photoPath, props.preview);
      p.log.info(buildContextLine(target));
      shown = index;
    }

    const action = await p.select({
      message: 'What now?',
      options: [
        ...plainMenuOptions(state, order, cursor, props.defaultPhotographer),
      ],
    });
    if (p.isCancel(action) || action === 'quit') break;

    const blocked: ReadonlySet<string> = blockedFields(state, index);
    if (blocked.has(action)) {
      p.log.warn(blockedText(action, target.sidecarPath));
      continue;
    }

    const values = fieldValues(state, index);
    // The prompts take one line and would drop the others.
    const current =
      action in values ? values[action as keyof typeof values] : '';
    if (typeof current === 'string' && /[\r\n]/u.test(current.trim())) {
      p.log.warn(
        `Can't edit ${action} here, it has several lines: use the full-screen editor or edit ${basename(target.sidecarPath)}`,
      );
      continue;
    }
    const save = async (
      edits: Parameters<typeof setPending>[2],
    ): Promise<void> => {
      const before = state.undo.length;
      const result = await savePhoto(state, index, edits, write);
      state = result.state;
      if (result.failure) {
        failures.set(target.sidecarPath, result.failure);
        p.log.error(
          `Could not save ${target.filename}: ${result.failure.message}`,
        );
      } else {
        failures.delete(target.sidecarPath);
        if (state.undo.length > before) {
          p.log.success(`Saved ${target.filename}`);
        }
      }
    };

    switch (action) {
      case 'next':
        cursor++;
        break;
      case 'previous':
        cursor--;
        break;
      case 'jump': {
        const to = await p.select({
          message: 'Which photo?',
          options: order.map((i, at) => {
            const t = state.targets[i];
            return {
              value: at,
              label: t?.currentValues.title || t?.filename || '',
              hint: t?.filename ?? '',
            };
          }),
          initialValue: cursor,
        });
        if (!p.isCancel(to)) cursor = to;
        break;
      }
      case 'undo': {
        const result = await undoLast(state, write);
        if (result) {
          state = result.state;
          const at = order.indexOf(result.index);
          if (at >= 0) cursor = at;
          p.log.warn(
            `Undid the change to ${state.targets[result.index]?.filename ?? ''}`,
          );
          shown = -1;
        }
        break;
      }
      case 'title':
      case 'caption': {
        const text = await p.text({
          message: action === 'title' ? 'Title' : 'Caption',
          initialValue: values[action].trim(),
          placeholder: 'Empty clears it',
        });
        if (!p.isCancel(text) && text.trim() !== values[action].trim()) {
          await save({ [action]: text.trim() });
        }
        break;
      }
      case 'location': {
        const { locations } = pools();
        const previous =
          cursor > 0 && order[cursor - 1] !== undefined
            ? fieldValues(state, order[cursor - 1] ?? 0).location
            : '';
        const picked = await p.autocomplete({
          message: 'Location (type to search; first entry uses what you typed)',
          options(): { value: string; label: string }[] {
            return [
              ...suggestionOptions(
                locations,
                this.userInput,
                slugifyLocation,
                '(no location)',
              ),
            ];
          },
          filter: () => true,
          initialUserInput: values.location || previous,
        });
        if (!p.isCancel(picked)) {
          await save({
            location: canonicalSpelling(locations, picked, slugifyLocation),
          });
        }
        break;
      }
      case 'photographer': {
        const { photographers } = pools();
        const picked = await p.autocomplete({
          message:
            'Photographer (type to search; first entry uses what you typed)',
          options(): { value: string; label: string }[] {
            return [
              ...suggestionOptions(
                photographers,
                this.userInput,
                slugify,
                `(${photographerFallback(props.defaultPhotographer)})`,
              ),
            ];
          },
          filter: () => true,
          initialUserInput: values.photographer,
        });
        if (!p.isCancel(picked) && picked !== values.photographer.trim()) {
          await save({ photographer: picked });
        }
        break;
      }
      case 'tags': {
        const { tags } = pools();
        const chosen = await p.autocompleteMultiselect({
          message: 'Tags (type to search, space to select)',
          options: tags.map((s) => ({
            value: s.value,
            label: `${s.value} (${String(s.count)})`,
          })),
          initialValues: values.tags.map((tag) =>
            canonicalSpelling(tags, tag, slugifyTag),
          ),
          required: false,
        });
        if (p.isCancel(chosen)) break;
        const added = await p.text({
          message: 'New tags (comma-separated, or leave empty)',
          defaultValue: '',
        });
        if (p.isCancel(added)) break;
        // The photo's own tags stay exactly as they are in the file.
        const picked = new Set(chosen.map(slugifyTag));
        const own = values.tags.filter((tag) => picked.has(slugifyTag(tag)));
        const have = new Set(own.map(slugifyTag));
        const next = [...own];
        for (const tag of [...chosen, ...parseTagInput(added)]) {
          const slug = slugifyTag(tag);
          if (have.has(slug)) continue;
          have.add(slug);
          next.push(canonicalSpelling(tags, tag, slugifyTag).toLowerCase());
        }
        await save({ tags: next });
        break;
      }
      case 'listed':
        await save({ listed: !values.listed });
        break;
      case 'license': {
        const picked = await p.select({
          message: 'License',
          options: [
            {
              value: '__default__',
              label: `Site default (${LICENSE_LABELS[props.defaultLicense] ?? props.defaultLicense})`,
            },
            ...KNOWN_LICENSE_TYPES.map((l) => ({
              value: l,
              label: LICENSE_LABELS[l] ?? l,
            })),
            { value: '__custom__', label: 'Custom text…' },
          ],
          initialValue: values.license ?? '__default__',
        });
        if (p.isCancel(picked)) break;
        if (picked === '__default__') await save({ license: null });
        else if (picked === '__custom__') {
          const text = await p.text({
            message: 'License text',
            initialValue: values.license ?? '',
          });
          if (!p.isCancel(text) && text.trim() !== '') {
            await save({ license: text.trim() });
          }
        } else await save({ license: picked });
        break;
      }
    }
  }

  const changed = hasNetChanges(state);
  const ended = result(changed, [...failures.values()]);
  p.outro(
    changed || (ended.galleries ?? []).length > 0
      ? 'Done. Your changes are saved.'
      : 'Done. Nothing changed.',
  );
  return ended;
}
