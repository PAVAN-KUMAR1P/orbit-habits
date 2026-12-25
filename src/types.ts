/**
 * Shared contract. Every module imports its field names from here.
 * Shape changes need a new SCHEMA_VERSION and a step in lib/storage.ts `migrations`.
 */

export const SCHEMA_VERSION = 1;

/** Local calendar day, "YYYY-MM-DD". Never a timestamp, so time zones cannot move it. */
export type ISODate = string;

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'anytime';

/** `binary` is yes/no. `quantity` counts units. `duration` and `reading` count minutes. */
export type HabitKind = 'binary' | 'quantity' | 'duration' | 'reading';

export type HabitColor = 'lagoon' | 'coral' | 'marigold' | 'plum' | 'leaf' | 'rose' | 'teal';

/**
 * What the habit asked for from a given day on. Edits append a rule instead of
 * rewriting history, so raising a target never breaks an old streak.
 */
export interface HabitRule {
  from: ISODate;
  /** 0 is Monday, 6 is Sunday. Empty while the habit is archived. */
  days: number[];
  target: number;
}

export interface Habit {
  id: string;
  name: string;
  kind: HabitKind;
  color: HabitColor;
  timeOfDay: TimeOfDay;
  /** Shown after amounts, such as "glasses" or "min". Empty for binary. */
  unit: string;
  /** Oldest first, never empty. */
  rules: HabitRule[];
  createdOn: ISODate;
  archived: boolean;
  order: number;
  updatedAt: string;
}

export interface ReadingNote {
  book?: string;
  pages?: number;
}

export type LogSource = 'tap' | 'quick' | 'focus' | 'edit';

/** One thing the user did. A day's progress is the sum of its entries. */
export interface LogEntry {
  id: string;
  habitId: string;
  date: ISODate;
  amount: number;
  loggedAt: string;
  source: LogSource;
  note?: ReadingNote;
}

export type FocusModeKind = 'countdown' | 'stopwatch';

/**
 * A running timer is stored as timestamps, never as a ticking number.
 * Elapsed time is always computed, so reloads and screen locks cannot lose any.
 */
export interface FocusSession {
  id: string;
  habitId: string;
  mode: FocusModeKind;
  /** Null for a stopwatch. */
  targetSeconds: number | null;
  /** Epoch milliseconds. */
  startedAt: number;
  pausedAt: number | null;
  /** Total length of finished pauses. */
  pausedMs: number;
}

export type ThemeChoice = 'dark' | 'light' | 'system';

/** `calm` stops everything that moves by itself. */
export type MotionChoice = 'full' | 'calm';

export interface Settings {
  theme: ThemeChoice;
  motion: MotionChoice;
  /** Prefills the book field. */
  lastBook: string;
  lastExportAt: string | null;
}

export interface AppState {
  version: typeof SCHEMA_VERSION;
  habits: Habit[];
  logs: LogEntry[];
  focus: FocusSession | null;
  settings: Settings;
}

/** The fields a form can edit. */
export interface HabitDraft {
  name: string;
  kind: HabitKind;
  color: HabitColor;
  timeOfDay: TimeOfDay;
  unit: string;
  days: number[];
  target: number;
}

export interface WidgetHabit {
  id: string;
  name: string;
  kind: HabitKind;
  color: HabitColor;
  amountToday: number;
  target: number;
  unit: string;
  done: boolean;
  streak: number;
}

/** Plain JSON for a native widget. Bump `version` if a field changes meaning. */
export interface WidgetSnapshot {
  version: 1;
  generatedAt: string;
  date: ISODate;
  reading: {
    habitId: string;
    minutesToday: number;
    targetMinutes: number;
    /** 0 to 1. */
    progress: number;
    streak: number;
  };
  /** At most three, in the user's order. */
  habits: WidgetHabit[];
  summary: { done: number; due: number };
  focus: FocusSession | null;
}
