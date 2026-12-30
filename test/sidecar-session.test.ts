import { describe, expect, it } from 'vitest';
import {
  blockedFields,
  createSession,
  discardPending,
  fieldValues,
  hasNetChanges,
  hasPending,
  isComplete,
  saveEdits,
  setPending,
  undoLast,
  type WriteFn,
} from '../src/sidecar-session.js';
import type {
  SidecarEditTarget,
  SidecarEdits,
  SidecarSnapshot,
} from '../src/sidecar-edit.js';

function target(
  name: string,
  values: Partial<SidecarSnapshot> = {},
): SidecarEditTarget {
  return {
    photoPath: `/g/${name}.jpg`,
    sidecarPath: `/g/${name}.yaml`,
    gallerySlug: 'g',
    filename: `${name}.jpg`,
    currentValues: {
      title: '',
      location: '',
      caption: '',
      tags: [],
      ...values,
    },
  };
}

function recorder(): { writes: [string, SidecarEdits][]; write: WriteFn } {
  const writes: [string, SidecarEdits][] = [];
  return {
    writes,
    write: (path, edits) => {
      writes.push([path, edits]);
      return Promise.resolve();
    },
  };
}

describe('sidecar session', () => {
  const targets = [
    target('a', {
      title: 'Alpha',
      location: 'Hamburg, Germany',
      tags: ['street'],
    }),
    target('b', { title: 'Beta' }),
  ];

  it('fieldValues merges pending edits over saved values', () => {
    const s = setPending(createSession(targets), 0, { caption: 'Rain' });
    expect(fieldValues(s, 0)).toEqual({
      title: 'Alpha',
      location: 'Hamburg, Germany',
      caption: 'Rain',
      tags: ['street'],
      photographer: '',
      license: undefined,
      listed: true,
    });
    expect(hasPending(s, 0)).toBe(true);
    expect(hasPending(discardPending(s, 0), 0)).toBe(false);
  });

  it('saves a photographer and undoes it (obscura-umji)', async () => {
    const { writes, write } = recorder();
    const start = createSession([target('a', { photographer: 'Jane' })]);
    const saved = await saveEdits(
      setPending(start, 0, { photographer: 'Kim' }),
      0,
      write,
    );
    expect(fieldValues(saved, 0).photographer).toBe('Kim');
    expect(hasNetChanges(saved)).toBe(true);
    const undone = await undoLast(saved, write);
    expect(writes).toEqual([
      ['/g/a.yaml', { photographer: 'Kim' }],
      ['/g/a.yaml', { photographer: 'Jane' }],
    ]);
    expect(undone && fieldValues(undone.state, 0).photographer).toBe('Jane');
    expect(undone && hasNetChanges(undone.state)).toBe(false);
  });

  it('clearing the photographer leaves none (obscura-umji)', async () => {
    const { write } = recorder();
    const start = createSession([target('a', { photographer: 'Jane' })]);
    const saved = await saveEdits(
      setPending(start, 0, { photographer: '' }),
      0,
      write,
    );
    expect(saved.targets[0]?.currentValues).not.toHaveProperty('photographer');
  });

  it('ignores edits to fields the editor cannot read', () => {
    const state = createSession([
      target('c', { unreadable: [{ field: 'tags', value: 'a, b' }] }),
    ]);
    expect([...blockedFields(state, 0)]).toEqual(['tags']);
    const next = setPending(state, 0, { tags: ['x'], location: 'Berlin' });
    expect(next.pending.get(0)).toEqual({ location: 'Berlin' });
    expect(hasPending(setPending(state, 0, { tags: ['x'] }), 0)).toBe(false);
  });

  it('changes nothing on a photo whose sidecar cannot be read', () => {
    const state = createSession([
      target('d', { problem: 'YAML error in line 1: …' }),
    ]);
    const next = setPending(state, 0, {
      title: 'x',
      location: 'x',
      caption: 'x',
      tags: ['x'],
      license: 'x',
      listed: false,
    });
    expect(next.pending.get(0)).toEqual({});
  });

  it('saveEdits writes only keys that differ from saved values', async () => {
    const { writes, write } = recorder();
    const s = setPending(createSession(targets), 0, {
      title: 'Alpha',
      caption: 'new',
    });
    const next = await saveEdits(s, 0, write);
    expect(writes).toEqual([['/g/a.yaml', { caption: 'new' }]]);
    expect(next.targets[0]?.currentValues.caption).toBe('new');
    expect(hasPending(next, 0)).toBe(false);
    expect(next.undo).toEqual([{ index: 0, previous: { caption: '' } }]);
  });

  it('saveEdits with no real change neither writes nor pushes undo', async () => {
    const { writes, write } = recorder();
    const s = setPending(createSession(targets), 1, {
      title: 'Beta',
      tags: [],
    });
    const next = await saveEdits(s, 1, write);
    expect(writes).toEqual([]);
    expect(next.undo).toEqual([]);
    expect(hasPending(next, 1)).toBe(false);
  });

  it('compares tags by content, not identity', async () => {
    const { writes, write } = recorder();
    const s = setPending(createSession(targets), 0, { tags: ['street'] });
    await saveEdits(s, 0, write);
    expect(writes).toEqual([]);
  });

  it('undoLast writes previous values back and returns the photo index', async () => {
    const { writes, write } = recorder();
    let s = setPending(createSession(targets), 1, {
      location: 'Berlin, Germany',
    });
    s = await saveEdits(s, 1, write);
    const undone = await undoLast(s, write);
    expect(undone?.index).toBe(1);
    expect(writes.at(-1)).toEqual(['/g/b.yaml', { location: '' }]);
    expect(undone?.state.targets[1]?.currentValues.location).toBe('');
    expect(undone?.state.undo).toEqual([]);
  });

  it('hides a photo; undo shows it again and removes the key', async () => {
    const { writes, write } = recorder();
    let s = setPending(createSession(targets), 0, { listed: false });
    expect(fieldValues(s, 0).listed).toBe(false);
    s = await saveEdits(s, 0, write);
    expect(writes).toEqual([['/g/a.yaml', { listed: false }]]);
    expect(s.targets[0]?.currentValues.listed).toBe(false);
    const undone = await undoLast(s, write);
    expect(writes.at(-1)).toEqual(['/g/a.yaml', { listed: true }]);
    expect(undone?.state.targets[0]?.currentValues.listed).toBeUndefined();
    expect(undone && fieldValues(undone.state, 0).listed).toBe(true);
  });

  it('hiding and showing again before saving changes nothing', () => {
    let s = setPending(createSession(targets), 0, { listed: false });
    s = setPending(s, 0, { listed: true });
    expect(hasPending(s, 0)).toBe(false);
  });

  it('fixing an unreadable listed value forgets it', async () => {
    const { write } = recorder();
    const s0 = createSession([target('c', { listedUnreadable: '"false"' })]);
    expect(fieldValues(s0, 0).listed).toBe(true);
    let s = setPending(s0, 0, { listed: false });
    s = setPending(s, 0, { listed: true });
    // Back to "listed", but the file still holds the unreadable value.
    expect(hasPending(s, 0)).toBe(true);
    s = await saveEdits(s, 0, write);
    expect(s.targets[0]?.currentValues.listedUnreadable).toBeUndefined();
  });

  it('a hidden photo can still be complete', () => {
    expect(
      isComplete({
        title: 'T',
        location: 'L',
        caption: 'C',
        tags: ['t'],
        photographer: '',
        license: undefined,
        listed: false,
      }),
    ).toBe(true);
  });

  it('undoLast discards pending edits on that photo first, without writing', async () => {
    const { writes, write } = recorder();
    let s = setPending(createSession(targets), 0, { caption: 'one' });
    s = await saveEdits(s, 0, write);
    s = setPending(s, 0, { caption: 'two' });
    const undone = await undoLast(s, write);
    expect(writes).toHaveLength(1);
    expect(undone?.state.undo).toHaveLength(1);
    expect(fieldValues(undone!.state, 0).caption).toBe('one');
  });

  it('undoLast with nothing to undo returns null', async () => {
    expect(await undoLast(createSession(targets), recorder().write)).toBeNull();
  });

  it('undo restores a removed license key with null', async () => {
    const { writes, write } = recorder();
    let s = setPending(createSession(targets), 0, { license: 'CC-BY-4.0' });
    s = await saveEdits(s, 0, write);
    expect(s.undo).toEqual([{ index: 0, previous: { license: null } }]);
    await undoLast(s, write);
    expect(writes.at(-1)).toEqual(['/g/a.yaml', { license: null }]);
  });

  it('hasNetChanges is false after a save followed by undo', async () => {
    const { write } = recorder();
    let s = setPending(createSession(targets), 0, { caption: 'x' });
    s = await saveEdits(s, 0, write);
    expect(hasNetChanges(s)).toBe(true);
    const undone = await undoLast(s, write);
    expect(hasNetChanges(undone!.state)).toBe(false);
  });

  it('isComplete needs title, location, caption and a tag', () => {
    const v = {
      title: 't',
      location: 'l',
      caption: 'c',
      tags: ['x'],
      photographer: '',
      license: undefined,
      listed: true,
    };
    expect(isComplete(v)).toBe(true);
    expect(isComplete({ ...v, tags: [] })).toBe(false);
    expect(isComplete({ ...v, caption: '' })).toBe(false);
  });
});
