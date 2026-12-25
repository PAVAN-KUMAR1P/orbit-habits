import { addDays } from '../lib/dates';
import { createHabit, EVERY_DAY } from '../lib/habits';
import { createInitialState, type StorageLike } from '../lib/storage';
import type { AppState, Habit, HabitDraft, ISODate, LogEntry } from '../types';

/** A Friday. */
export const TODAY: ISODate = '2026-12-25';

export function makeHabit(draft: Partial<HabitDraft> = {}, createdOn: ISODate = addDays(TODAY, -60), id = 'habit'): Habit {
  return createHabit(
    { name: 'Walk', kind: 'binary', color: 'plum', timeOfDay: 'morning', unit: '', days: EVERY_DAY, target: 1, ...draft },
    createdOn,
    1,
    id,
  );
}

export const makeLog = (date: ISODate, amount = 1, habitId = 'habit', id = `${habitId}-${date}-${amount}`): LogEntry => ({
  id,
  habitId,
  date,
  amount,
  loggedAt: `${date}T10:00:00.000Z`,
  source: 'tap',
});

/** "x" is done and "." is missed. The last character is today. */
export const logsFrom = (pattern: string, today = TODAY): LogEntry[] =>
  [...pattern].flatMap((mark, i) => (mark === 'x' ? [makeLog(addDays(today, i - pattern.length + 1))] : []));

export const makeState = (habits: Habit[] = [], logs: LogEntry[] = []): AppState => {
  const initial = createInitialState(addDays(TODAY, -60));
  return { ...initial, habits: [...initial.habits, ...habits], logs };
};

export function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}
