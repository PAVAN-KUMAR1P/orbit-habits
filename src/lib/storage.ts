import {
  type AppState,
  type FocusSession,
  type Habit,
  type HabitColor,
  type HabitKind,
  type HabitRule,
  type ISODate,
  type LogEntry,
  type LogSource,
  type MotionChoice,
  type ReadingNote,
  SCHEMA_VERSION,
  type Settings,
  type ThemeChoice,
  type TimeOfDay,
  type WidgetSnapshot,
} from '../types';
import { isISODate, today as currentDay } from './dates';
import {
  dueHabits,
  EVERY_DAY,
  indexLogs,
  isDue,
  progressOn,
  READING_ID,
  readingHabit,
  TIMES_OF_DAY,
} from './habits';
import { getStreak } from './streak';

export const STORAGE_KEY = 'habit_tracker_v1';
/** Unreadable data is moved here instead of being thrown away. */
export const DAMAGED_KEY = `${STORAGE_KEY}_damaged`;
const APP_ID = 'habit-tracker';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Reading `window.localStorage` can itself throw when site data is blocked. */
export function browserStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createInitialState(date: ISODate = currentDay()): AppState {
  return {
    version: SCHEMA_VERSION,
    habits: [readingHabit(date)],
    logs: [],
    focus: null,
    settings: { theme: 'dark', motion: 'full', lastBook: '', lastExportAt: null },
  };
}

// ---------------------------------------------------------------------------
// Validation. Saved data and backups are both untrusted: users edit files,
// other tabs run older versions, and writes can be cut short.
// ---------------------------------------------------------------------------

type Json = Record<string, unknown>;

const KINDS: HabitKind[] = ['binary', 'quantity', 'duration', 'reading'];
const COLORS: HabitColor[] = ['lagoon', 'coral', 'marigold', 'plum', 'leaf', 'rose', 'teal'];
const SOURCES: LogSource[] = ['tap', 'quick', 'focus', 'edit'];
const THEMES: ThemeChoice[] = ['dark', 'light', 'system'];
const MOTIONS: MotionChoice[] = ['full', 'calm'];
const MAX_AMOUNT = 100_000;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

const text = (value: unknown, maxLength: number): string =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : '';

const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= MAX_AMOUNT;

const timestamp = (value: unknown): string | null =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : null;

function parseRules(value: unknown, createdOn: ISODate): HabitRule[] {
  const rules = (Array.isArray(value) ? value : []).flatMap((item): HabitRule[] => {
    if (!isObject(item) || !isISODate(item.from) || !Array.isArray(item.days)) return [];
    const days = EVERY_DAY.filter((day) => (item.days as unknown[]).includes(day));
    return [{ from: item.from, days, target: isAmount(item.target) ? item.target : 1 }];
  });
  rules.sort((a, b) => a.from.localeCompare(b.from));
  return rules.length > 0 ? rules : [{ from: createdOn, days: EVERY_DAY, target: 1 }];
}

function parseHabit(value: unknown, position: number): Habit | null {
  if (!isObject(value)) return null;
  const id = text(value.id, 100);
  const name = text(value.name, 60);
  if (!id || !name) return null;

  const createdOn = isISODate(value.createdOn) ? value.createdOn : currentDay();
  const kind = id === READING_ID ? 'reading' : oneOf(value.kind, KINDS, 'binary');
  return {
    id,
    name,
    // Only the built-in habit may be the reading habit.
    kind: kind === 'reading' && id !== READING_ID ? 'duration' : kind,
    color: oneOf(value.color, COLORS, 'lagoon'),
    timeOfDay: oneOf<TimeOfDay>(value.timeOfDay, TIMES_OF_DAY, 'anytime'),
    unit: text(value.unit, 20),
    rules: parseRules(value.rules, createdOn),
    createdOn,
    archived: value.archived === true,
    order: typeof value.order === 'number' && Number.isFinite(value.order) ? value.order : position,
    updatedAt: timestamp(value.updatedAt) ?? new Date(0).toISOString(),
  };
}

function parseNote(value: unknown): ReadingNote | undefined {
  if (!isObject(value)) return undefined;
  const book = text(value.book, 120);
  const note: ReadingNote = {
    ...(book && { book }),
    ...(isAmount(value.pages) && { pages: Math.round(value.pages) }),
  };
  return Object.keys(note).length > 0 ? note : undefined;
}

function parseLog(value: unknown): LogEntry | null {
  if (!isObject(value)) return null;
  const id = text(value.id, 100);
  const habitId = text(value.habitId, 100);
  if (!id || !habitId || !isISODate(value.date) || !isAmount(value.amount)) return null;
  const note = parseNote(value.note);
  return {
    id,
    habitId,
    date: value.date,
    amount: value.amount,
    loggedAt: timestamp(value.loggedAt) ?? `${value.date}T12:00:00.000Z`,
    source: oneOf(value.source, SOURCES, 'edit'),
    ...(note && { note }),
  };
}

function parseFocus(value: unknown): FocusSession | null {
  if (!isObject(value)) return null;
  const isTime = (time: unknown): time is number => typeof time === 'number' && Number.isFinite(time) && time >= 0;
  const id = text(value.id, 100);
  const habitId = text(value.habitId, 100);
  if (!id || !habitId || !isTime(value.startedAt)) return null;

  const targetSeconds = isAmount(value.targetSeconds) ? value.targetSeconds : null;
  return {
    id,
    habitId,
    mode: targetSeconds === null ? 'stopwatch' : 'countdown',
    targetSeconds,
    startedAt: value.startedAt,
    pausedAt: isTime(value.pausedAt) ? value.pausedAt : null,
    pausedMs: isTime(value.pausedMs) ? value.pausedMs : 0,
  };
}

function parseSettings(value: unknown): Settings {
  const settings = isObject(value) ? value : {};
  return {
    theme: oneOf(settings.theme, THEMES, 'dark'),
    motion: oneOf(settings.motion, MOTIONS, 'full'),
    lastBook: text(settings.lastBook, 120),
    lastExportAt: timestamp(settings.lastExportAt),
  };
}

function uniqueById<T extends { id: string }>(items: (T | null)[]): T[] {
  const seen = new Map<string, T>();
  for (const item of items) {
    if (item && !seen.has(item.id)) seen.set(item.id, item);
  }
  return [...seen.values()];
}

/**
 * Each entry upgrades data saved by that version to the next one. The storage
 * key stays the same, so an upgrade happens in place on the first load.
 */
const migrations: Record<number, (old: Json) => Json> = {
  // Version 0 is data without a version field.
  0: (old) => ({ ...old, version: 1 }),
};

export class DataError extends Error {}

/** Upgrades and cleans any parsed JSON. Bad records are dropped, good ones survive. */
export function normalizeState(value: unknown): AppState {
  if (!isObject(value) || !Array.isArray(value.habits) || !Array.isArray(value.logs)) {
    throw new DataError('This file does not contain habit tracker data.');
  }

  let data: Json = value;
  let version = typeof data.version === 'number' ? data.version : 0;
  if (version > SCHEMA_VERSION) {
    throw new DataError('This data comes from a newer version of the app. Update the app first.');
  }
  while (version < SCHEMA_VERSION) {
    const migrate = migrations[version];
    if (!migrate) throw new DataError('This data uses a version the app cannot read.');
    data = migrate(data);
    version += 1;
  }

  const habits = uniqueById((data.habits as unknown[]).map(parseHabit));
  if (!habits.some((habit) => habit.id === READING_ID)) habits.unshift(readingHabit(currentDay()));

  const habitIds = new Set(habits.map((habit) => habit.id));
  const logs = uniqueById((data.logs as unknown[]).map(parseLog)).filter((log) => habitIds.has(log.habitId));
  const focus = parseFocus(data.focus);

  return {
    version: SCHEMA_VERSION,
    habits,
    logs,
    focus: focus && habitIds.has(focus.habitId) ? focus : null,
    settings: parseSettings(data.settings),
  };
}

// ---------------------------------------------------------------------------
// Load and save
// ---------------------------------------------------------------------------

export interface LoadResult {
  state: AppState;
  /** True when saved data could not be read and a copy was set aside. */
  wasDamaged: boolean;
}

export function parseSaved(raw: string | null, storage: StorageLike | null): LoadResult {
  if (raw === null) return { state: createInitialState(), wasDamaged: false };
  try {
    return { state: normalizeState(JSON.parse(raw)), wasDamaged: false };
  } catch {
    try {
      storage?.setItem(DAMAGED_KEY, raw);
    } catch {
      // No room for the copy. The original stays in place until the next save.
    }
    return { state: createInitialState(), wasDamaged: true };
  }
}

export function loadState(storage: StorageLike | null = browserStorage()): LoadResult {
  let raw: string | null = null;
  try {
    raw = storage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    // Reading is blocked. Start empty, and saving will report the problem.
  }
  return parseSaved(raw, storage);
}

let saveListener: ((raw: string) => void) | null = null;

/** Called with the exact text after every successful save. The Android app keeps a second copy with it. */
export function onSaved(listener: ((raw: string) => void) | null) {
  saveListener = listener;
}

export type SaveResult = 'saved' | 'full' | 'blocked';

export function saveRaw(raw: string, storage: StorageLike | null): SaveResult {
  if (!storage) return 'blocked';
  try {
    storage.setItem(STORAGE_KEY, raw);
    saveListener?.(raw);
    return 'saved';
  } catch (error) {
    const name = error instanceof Error || error instanceof DOMException ? error.name : '';
    return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' ? 'full' : 'blocked';
  }
}

// ---------------------------------------------------------------------------
// Backup
// ---------------------------------------------------------------------------

export function exportBackup(state: AppState, now = new Date()): string {
  // A running timer belongs to this device, so it stays out of the file.
  const data: AppState = { ...state, focus: null };
  return JSON.stringify({ app: APP_ID, exportedAt: now.toISOString(), ...data }, null, 2);
}

/** Throws a DataError with a message that can be shown to the user. */
export function parseBackup(fileText: string): AppState {
  let data: unknown;
  try {
    data = JSON.parse(fileText);
  } catch {
    throw new DataError('This file is not a backup. It may be damaged or cut short.');
  }
  return { ...normalizeState(data), focus: null };
}

/**
 * Adds a backup to what is already here. Entries are matched by id, so
 * importing the same file twice changes nothing. For a habit on both sides,
 * the most recently edited version wins.
 */
export function mergeStates(current: AppState, incoming: AppState): AppState {
  const habits = new Map(current.habits.map((habit) => [habit.id, habit]));
  for (const habit of incoming.habits) {
    const existing = habits.get(habit.id);
    if (!existing || habit.updatedAt > existing.updatedAt) habits.set(habit.id, habit);
  }

  const known = new Set(current.logs.map((log) => log.id));
  const added = incoming.logs.filter((log) => !known.has(log.id));
  return {
    ...current,
    habits: [...habits.values()],
    logs: added.length > 0 ? [...current.logs, ...added] : current.logs,
  };
}

// ---------------------------------------------------------------------------
// Widget bridge
// ---------------------------------------------------------------------------

/**
 * Everything a native widget needs, as plain JSON. A Capacitor plugin can call
 * this after each change and hand the result to the home screen widget.
 */
export function getWidgetSnapshot(
  state: AppState = loadState().state,
  date: ISODate = currentDay(),
  now: Date = new Date(),
): WidgetSnapshot {
  const index = indexLogs(state.logs);
  const reading = state.habits.find((habit) => habit.id === READING_ID) ?? readingHabit(date);
  const readingProgress = progressOn(reading, date, index);
  const due = dueHabits(state, date);

  return {
    version: 1,
    generatedAt: now.toISOString(),
    date,
    reading: {
      habitId: reading.id,
      minutesToday: readingProgress.amount,
      targetMinutes: readingProgress.target,
      progress: readingProgress.ratio,
      streak: getStreak(reading, index, date).current,
    },
    habits: due
      .filter((habit) => habit.id !== READING_ID)
      .slice(0, 3)
      .map((habit) => {
        const progress = progressOn(habit, date, index);
        return {
          id: habit.id,
          name: habit.name,
          kind: habit.kind,
          color: habit.color,
          amountToday: progress.amount,
          target: progress.target,
          unit: habit.unit,
          done: progress.done,
          streak: getStreak(habit, index, date).current,
        };
      }),
    summary: {
      done: due.filter((habit) => isDue(habit, date) && progressOn(habit, date, index).done).length,
      due: due.length,
    },
    focus: state.focus,
  };
}
