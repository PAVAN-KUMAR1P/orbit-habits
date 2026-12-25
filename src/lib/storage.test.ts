import { describe, expect, it } from 'vitest';
import { makeHabit, makeLog, makeState, memoryStorage, TODAY } from '../test/helpers';
import { READING_ID } from './habits';
import {
  DAMAGED_KEY,
  exportBackup,
  getWidgetSnapshot,
  loadState,
  mergeStates,
  normalizeState,
  parseBackup,
  STORAGE_KEY,
} from './storage';

describe('loading', () => {
  it('starts with the reading habit when storage is empty', () => {
    const { state, wasDamaged } = loadState(memoryStorage());
    expect(state.habits.map((habit) => habit.id)).toEqual([READING_ID]);
    expect(wasDamaged).toBe(false);
  });

  it.each(['', '{"version":1,"habits":[', 'null', '[]', '"text"', '{"version":1}'])(
    'survives damaged data (%s) and keeps a copy',
    (raw) => {
      const storage = memoryStorage({ [STORAGE_KEY]: raw });
      const { state, wasDamaged } = loadState(storage);
      expect(wasDamaged).toBe(true);
      expect(state.habits).toHaveLength(1);
      expect(storage.data.get(DAMAGED_KEY)).toBe(raw);
    },
  );

  it('works when the browser blocks storage', () => {
    const blocked = {
      getItem: () => {
        throw new DOMException('denied', 'SecurityError');
      },
      setItem: () => {},
      removeItem: () => {},
    };
    expect(loadState(blocked).state.habits).toHaveLength(1);
    expect(loadState(null).state.habits).toHaveLength(1);
  });

  it('drops bad records and keeps good ones', () => {
    const good = makeState([makeHabit()], [makeLog(TODAY)]);
    const state = normalizeState({
      ...good,
      habits: [...good.habits, null, { id: 'x' }, { ...makeHabit(), name: 'Duplicate id' }],
      logs: [
        ...good.logs,
        makeLog('2026-02-30', 1, 'habit', 'bad-date'),
        makeLog(TODAY, -5, 'habit', 'negative'),
        makeLog(TODAY, Number.NaN, 'habit', 'nan'),
        makeLog(TODAY, 1, 'gone', 'unknown-habit'),
      ],
      focus: { id: 'f', habitId: 'gone', startedAt: 1 },
      settings: { theme: 'purple' },
    });
    expect(state.habits.map((habit) => habit.name)).toEqual(['Reading', 'Walk']);
    expect(state.logs).toEqual(good.logs);
    expect(state.focus).toBeNull();
    expect(state.settings.theme).toBe('dark');
  });

  it('upgrades data saved without a version', () => {
    const { version: _version, ...old } = makeState([makeHabit()]);
    expect(normalizeState(old).version).toBe(1);
  });
});

describe('backup', () => {
  const state = makeState([makeHabit()], [{ ...makeLog(TODAY), note: { book: 'Dune', pages: 12 } }]);

  it('restores exactly what was exported', () => {
    expect(parseBackup(exportBackup(state))).toEqual(state);
  });

  it('changes nothing when the same file is imported twice', () => {
    const once = mergeStates(makeState(), parseBackup(exportBackup(state)));
    expect(mergeStates(once, parseBackup(exportBackup(state)))).toEqual(once);
    expect(once.logs).toHaveLength(1);
  });

  it('keeps the newest edit of a habit from two devices', () => {
    const phone = makeState([{ ...makeHabit(), name: 'Old name', updatedAt: '2026-12-01T00:00:00.000Z' }]);
    const laptop = makeState([{ ...makeHabit(), name: 'New name', updatedAt: '2026-12-02T00:00:00.000Z' }]);
    const nameIn = (merged: typeof phone) => merged.habits.find((habit) => habit.id === 'habit')?.name;
    expect(nameIn(mergeStates(phone, laptop))).toBe('New name');
    expect(nameIn(mergeStates(laptop, phone))).toBe('New name');
  });

  it.each([
    ['not json', /not a backup/],
    ['{"hello":1}', /does not contain/],
    ['{"version":99,"habits":[],"logs":[]}', /newer version/],
  ])('explains why %s cannot be used', (text, message) => {
    expect(() => parseBackup(text)).toThrow(message);
  });
});

describe('widget snapshot', () => {
  it('is plain JSON with reading and the first three planned habits', () => {
    const habits = ['a', 'b', 'c', 'd'].map((id, i) => ({ ...makeHabit({ name: id }, TODAY, id), order: i + 1 }));
    const state = makeState(habits, [makeLog(TODAY, 15, READING_ID), makeLog(TODAY, 1, 'b')]);
    const snapshot = getWidgetSnapshot(state, TODAY);

    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
    expect(snapshot.reading).toMatchObject({ minutesToday: 15, targetMinutes: 30, progress: 0.5 });
    expect(snapshot.habits.map((habit) => [habit.id, habit.done])).toEqual([
      ['a', false],
      ['b', true],
      ['c', false],
    ]);
    expect(snapshot.summary).toEqual({ done: 1, due: 5 });
  });
});
