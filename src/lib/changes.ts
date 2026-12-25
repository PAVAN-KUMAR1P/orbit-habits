import type {
  AppState,
  FocusSession,
  Habit,
  HabitDraft,
  ISODate,
  LogEntry,
  LogSource,
  ReadingNote,
  Settings,
} from '../types';
import { addDays, toISODate } from './dates';
import {
  createHabit,
  editHabit,
  formatAmount,
  indexLogs,
  newId,
  progressOn,
  READING_ID,
  ruleOn,
  tapAmount,
  withRule,
} from './habits';
import { createInitialState, mergeStates } from './storage';

/**
 * A user action as data. `apply` returns the same object when there is nothing
 * to do. `revert` undoes only this action, so an undo is safe even if another
 * tab saved something in between.
 */
export interface Change {
  /** Shown in the undo toast. Omit it for silent changes. */
  message?: string;
  apply: (state: AppState) => AppState;
  revert?: (state: AppState) => AppState;
  /** Changes with the same key are ignored for a moment, which stops double taps. */
  tapKey?: string;
}

const addLogs = (logs: LogEntry[]) => (state: AppState): AppState => {
  const known = new Set(state.logs.map((log) => log.id));
  const added = logs.filter((log) => !known.has(log.id));
  return added.length > 0 ? { ...state, logs: [...state.logs, ...added] } : state;
};

const removeLogs = (ids: string[]) => (state: AppState): AppState => {
  const logs = state.logs.filter((log) => !ids.includes(log.id));
  return logs.length < state.logs.length ? { ...state, logs } : state;
};

const replaceHabit = (id: string, update: (habit: Habit) => Habit) => (state: AppState): AppState => ({
  ...state,
  habits: state.habits.map((habit) => (habit.id === id ? update(habit) : habit)),
});

function createLog(
  habitId: string,
  date: ISODate,
  amount: number,
  source: LogSource,
  note?: ReadingNote,
): LogEntry {
  return {
    id: newId(),
    habitId,
    date,
    amount,
    loggedAt: new Date().toISOString(),
    source,
    ...(note && { note }),
  };
}

export function logAmount(habit: Habit, amount: number, date: ISODate, source: LogSource): Change {
  const log = createLog(habit.id, date, amount, source);
  return {
    message: `Added ${formatAmount(habit, amount)} to ${habit.name}`,
    apply: addLogs([log]),
    revert: removeLogs([log.id]),
    tapKey: `log:${habit.id}:${amount}`,
  };
}

/** Completes the day in one tap, or clears it if it was already complete. */
export function toggleDone(state: AppState, habit: Habit, date: ISODate): Change {
  const progress = progressOn(habit, date, indexLogs(state.logs));
  const tapKey = `toggle:${habit.id}:${date}`;

  if (progress.done) {
    const cleared = state.logs.filter((log) => log.habitId === habit.id && log.date === date);
    return {
      message: `${habit.name} marked not done`,
      apply: removeLogs(cleared.map((log) => log.id)),
      revert: addLogs(cleared),
      tapKey,
    };
  }

  const log = createLog(habit.id, date, progress.target - progress.amount, 'tap');
  return {
    message: `${habit.name} done`,
    apply: addLogs([log]),
    revert: removeLogs([log.id]),
    tapKey,
  };
}

/** What the button on a habit does: check it off, add one, or add fifteen minutes. */
export const oneTap = (state: AppState, habit: Habit, date: ISODate): Change =>
  habit.kind === 'binary' ? toggleDone(state, habit, date) : logAmount(habit, tapAmount(habit), date, 'tap');

/** Sets a day's total. Going down takes from the newest entries first, so notes on older ones stay. */
export function setAmount(state: AppState, habit: Habit, date: ISODate, amount: number): Change {
  const before = state.logs.filter((log) => log.habitId === habit.id && log.date === date);
  let difference = amount - before.reduce((sum, log) => sum + log.amount, 0);
  let after = before;

  if (difference > 0) {
    after = [...before, createLog(habit.id, date, difference, 'edit')];
  } else {
    after = [];
    for (const log of before.toReversed()) {
      const taken = Math.min(log.amount, -difference);
      difference += taken;
      if (log.amount > taken) after.unshift({ ...log, amount: log.amount - taken });
    }
  }

  const swap = (next: LogEntry[]) => (current: AppState): AppState => ({
    ...current,
    logs: [...current.logs.filter((log) => log.habitId !== habit.id || log.date !== date), ...next],
  });
  return { apply: swap(after), revert: swap(before) };
}

const cleanNote = (note: ReadingNote): ReadingNote | undefined => {
  const book = note.book?.trim();
  const cleaned: ReadingNote = { ...(book && { book }), ...(note.pages && { pages: note.pages }) };
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
};

export function setNote(logId: string, input: ReadingNote): Change {
  const note = cleanNote(input);
  return {
    apply: (state) => ({
      ...state,
      logs: state.logs.map((log) => {
        if (log.id !== logId) return log;
        const { note: _previous, ...rest } = log;
        return note ? { ...rest, note } : rest;
      }),
      settings: note?.book ? { ...state.settings, lastBook: note.book } : state.settings,
    }),
  };
}

export function addHabit(draft: HabitDraft, date: ISODate): Change {
  const id = newId();
  return {
    message: `${draft.name} added`,
    apply: (state) => {
      const order = Math.max(0, ...state.habits.map((habit) => habit.order)) + 1;
      return { ...state, habits: [...state.habits, createHabit(draft, date, order, id)] };
    },
    revert: (state) => ({
      ...state,
      habits: state.habits.filter((habit) => habit.id !== id),
      logs: state.logs.filter((log) => log.habitId !== id),
    }),
    tapKey: `add:${draft.name}`,
  };
}

export const updateHabit = (habit: Habit, draft: HabitDraft, date: ISODate): Change => ({
  message: 'Changes saved',
  apply: replaceHabit(habit.id, (current) => editHabit(current, draft, date)),
  revert: replaceHabit(habit.id, () => habit),
});

/** Archiving adds an empty schedule, so the days it was away never count as missed. */
export function setArchived(state: AppState, habit: Habit, archived: boolean, date: ISODate): Change {
  const doneToday = progressOn(habit, date, indexLogs(state.logs)).done;
  const lastActive = habit.rules.findLast((rule) => rule.days.length > 0) ?? ruleOn(habit, date);
  const rule = archived
    ? { ...lastActive, days: [], from: doneToday ? addDays(date, 1) : date }
    : { ...lastActive, from: date };

  return {
    message: archived ? `${habit.name} archived` : `${habit.name} restored`,
    apply: replaceHabit(habit.id, (current) => ({
      ...current,
      archived,
      rules: withRule(current.rules, rule),
      updatedAt: new Date().toISOString(),
    })),
    revert: replaceHabit(habit.id, () => habit),
  };
}

export function deleteHabit(state: AppState, habit: Habit): Change {
  if (habit.id === READING_ID) return { apply: (current) => current };
  const logs = state.logs.filter((log) => log.habitId === habit.id);
  return {
    message: `${habit.name} deleted`,
    apply: (current) => ({
      ...current,
      habits: current.habits.filter((item) => item.id !== habit.id),
      logs: current.logs.filter((log) => log.habitId !== habit.id),
      focus: current.focus?.habitId === habit.id ? null : current.focus,
    }),
    revert: (current) => addLogs(logs)({ ...current, habits: [...current.habits, habit] }),
  };
}

/** Swaps a habit with its neighbour in the given visible order. */
export function moveHabit(visible: Habit[], id: string, step: -1 | 1): Change {
  const from = visible.findIndex((habit) => habit.id === id);
  const habit = visible[from];
  const other = visible[from + step];
  if (!habit || !other) return { apply: (state) => state };

  const swap = (state: AppState): AppState => ({
    ...state,
    habits: state.habits.map((item) => {
      if (item.id === habit.id) return { ...item, order: other.order };
      if (item.id === other.id) return { ...item, order: habit.order };
      return item;
    }),
  });
  return { apply: swap };
}

export const setFocus = (session: FocusSession): Change => ({
  apply: (state) => ({ ...state, focus: session }),
});

/** Updates the running session only if it is still the same one. */
export const updateFocus = (id: string, update: (session: FocusSession) => FocusSession): Change => ({
  apply: (state) => (state.focus?.id === id ? { ...state, focus: update(state.focus) } : state),
});

export const discardFocus = (session: FocusSession): Change => ({
  message: 'Session discarded',
  apply: (state) => (state.focus?.id === session.id ? { ...state, focus: null } : state),
  revert: (state) => (state.focus ? state : { ...state, focus: session }),
});

/**
 * Turns the session into a log entry. The entry reuses the session id, so
 * finishing twice (a double tap, or a second tab) can only ever log once.
 * It counts for the day the session started, even past midnight.
 */
export function finishFocus(session: FocusSession, habit: Habit, minutes: number, input: ReadingNote): Change {
  const note = cleanNote(input);
  const log: LogEntry = {
    ...createLog(habit.id, toISODate(new Date(session.startedAt)), minutes, 'focus', note),
    id: session.id,
  };
  return {
    message: `Logged ${formatAmount(habit, minutes)} of ${habit.name}`,
    apply: (state) => {
      if (state.focus?.id !== session.id) return state;
      const next = addLogs([log])({ ...state, focus: null });
      return note?.book ? { ...next, settings: { ...next.settings, lastBook: note.book } } : next;
    },
    revert: removeLogs([log.id]),
  };
}

export const updateSettings = (settings: Partial<Settings>): Change => ({
  apply: (state) => ({ ...state, settings: { ...state.settings, ...settings } }),
});

export const importMerge = (before: AppState, incoming: AppState): Change => ({
  message: 'Backup merged',
  apply: (state) => mergeStates(state, incoming),
  revert: () => before,
});

export const importReplace = (before: AppState, incoming: AppState): Change => ({
  message: 'Backup restored',
  apply: () => incoming,
  revert: () => before,
});

export const eraseEverything = (before: AppState): Change => ({
  message: 'Everything erased',
  apply: (state) => ({ ...createInitialState(), settings: { ...state.settings, lastBook: '', lastExportAt: null } }),
  revert: () => before,
});
