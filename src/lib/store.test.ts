import { describe, expect, it } from 'vitest';
import { makeHabit, makeLog, makeState, memoryStorage, TODAY } from '../test/helpers';
import { deleteHabit, finishFocus, logAmount, setAmount, setFocus, toggleDone } from './changes';
import { startSession } from './focus';
import { READING_ID } from './habits';
import { STORAGE_KEY } from './storage';
import { createStore } from './store';

function setUp(state = makeState([makeHabit()])) {
  const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify(state) });
  let now = 1_000_000;
  const store = createStore(storage, () => now);
  const habit = (id = 'habit') => store.getState().habits.find((item) => item.id === id)!;
  return { storage, store, habit, wait: (ms: number) => (now += ms) };
}

describe('taps', () => {
  it('ignores the second half of a double tap', () => {
    const { store, habit, wait } = setUp();
    store.dispatch(toggleDone(store.getState(), habit(), TODAY));
    wait(120);
    expect(store.dispatch(toggleDone(store.getState(), habit(), TODAY))).toBe(false);
    expect(store.getState().logs).toHaveLength(1);
  });

  it('allows a slower second tap', () => {
    const { store, habit, wait } = setUp();
    const add = () => store.dispatch(logAmount(habit(READING_ID), 15, TODAY, 'quick'));
    add();
    wait(400);
    add();
    expect(store.getState().logs).toHaveLength(2);
  });
});

describe('undo', () => {
  it('removes only the undone entry', () => {
    const { store, habit, wait } = setUp();
    store.dispatch(logAmount(habit(READING_ID), 5, TODAY, 'quick'));
    const undo = store.getNotice()!.undo!;
    wait(1000);
    store.dispatch(logAmount(habit(READING_ID), 15, TODAY, 'quick'));
    undo();
    expect(store.getState().logs.map((log) => log.amount)).toEqual([15]);
  });

  it('brings back a deleted habit with its history', () => {
    const { store, habit } = setUp(makeState([makeHabit()], [makeLog(TODAY)]));
    store.dispatch(deleteHabit(store.getState(), habit()));
    expect(store.getState().logs).toHaveLength(0);
    store.getNotice()!.undo!();
    expect(habit().name).toBe('Walk');
    expect(store.getState().logs).toHaveLength(1);
  });
});

describe('saving', () => {
  it('keeps changes made by another tab', () => {
    const { storage, store, habit } = setUp();
    const otherTab = createStore(storage);
    otherTab.dispatch(logAmount(habit(READING_ID), 30, TODAY, 'quick'));
    store.dispatch(toggleDone(store.getState(), habit(), TODAY));
    expect(store.getState().logs).toHaveLength(2);
    expect(JSON.parse(storage.data.get(STORAGE_KEY)!).logs).toHaveLength(2);
  });

  it('does not show a tick as done when storage is full', () => {
    const { storage, store, habit } = setUp();
    storage.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    expect(store.dispatch(toggleDone(store.getState(), habit(), TODAY))).toBe(false);
    expect(store.getState().logs).toHaveLength(0);
    expect(store.getNotice()?.message).toMatch(/storage is full/);
  });

  it('still works, with a warning, when storage is blocked', () => {
    const store = createStore(null);
    expect(store.getNotice()?.message).toMatch(/blocking storage/);
    const reading = store.getState().habits[0]!;
    expect(store.dispatch(logAmount(reading, 5, TODAY, 'quick'))).toBe(true);
    expect(store.getState().logs).toHaveLength(1);
  });
});

describe('finishing a session', () => {
  it('logs once, even if finished twice', () => {
    const { store, habit } = setUp();
    const session = startSession(READING_ID, 'countdown', 25, Date.now());
    store.dispatch(setFocus(session));
    const finish = finishFocus(session, habit(READING_ID), 25, {});
    expect(store.dispatch(finish)).toBe(true);
    expect(store.dispatch(finish)).toBe(false);
    expect(store.getState().logs).toHaveLength(1);
    expect(store.getState().focus).toBeNull();
  });

  it('counts for the day it started when it runs past midnight', () => {
    const { store, habit } = setUp();
    const session = startSession(READING_ID, 'stopwatch', 0, new Date(2026, 11, 24, 23, 50).getTime());
    store.dispatch(setFocus(session));
    store.dispatch(finishFocus(session, habit(READING_ID), 20, {}));
    expect(store.getState().logs[0]?.date).toBe('2026-12-24');
  });

  it('saves no empty note, and remembers the last book', () => {
    const { store, habit } = setUp();
    const log = (note: { book?: string; pages?: number }) => {
      const session = startSession(READING_ID, 'stopwatch', 0, Date.now());
      store.dispatch(setFocus(session));
      store.dispatch(finishFocus(session, habit(READING_ID), 10, note));
      return store.getState().logs.at(-1)!;
    };
    expect(log({ book: '   ', pages: 0 })).not.toHaveProperty('note');
    expect(log({ book: ' Dune ', pages: 12 }).note).toEqual({ book: 'Dune', pages: 12 });
    expect(store.getState().settings.lastBook).toBe('Dune');
  });
});

describe('editing a day', () => {
  it('keeps the note on older entries when the total goes down', () => {
    const noted = { ...makeLog(TODAY, 20, READING_ID, 'noted'), note: { book: 'Dune' } };
    const { store, habit } = setUp(makeState([], [noted, makeLog(TODAY, 10, READING_ID, 'later')]));
    store.dispatch(setAmount(store.getState(), habit(READING_ID), TODAY, 15));
    expect(store.getState().logs).toEqual([{ ...noted, amount: 15 }]);
  });
});
