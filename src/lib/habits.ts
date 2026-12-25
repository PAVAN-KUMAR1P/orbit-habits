import type {
  AppState,
  Habit,
  HabitDraft,
  HabitRule,
  ISODate,
  LogEntry,
  TimeOfDay,
} from '../types';
import { weekdayIndex } from './dates';

/** The one built-in habit. It always exists and drives the reading card. */
export const READING_ID = 'reading';
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
export const TIMES_OF_DAY: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'anytime'];

export const newId = (): string =>
  // randomUUID is missing when the page is opened over plain http on a phone.
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

export const isTimed = (habit: Habit): boolean => habit.kind === 'duration' || habit.kind === 'reading';

/** Totals per habit per day. */
export type LogIndex = Map<string, Map<ISODate, number>>;

const indexCache = new WeakMap<LogEntry[], LogIndex>();

export function indexLogs(logs: LogEntry[]): LogIndex {
  const cached = indexCache.get(logs);
  if (cached) return cached;

  const index: LogIndex = new Map();
  for (const log of logs) {
    let days = index.get(log.habitId);
    if (!days) index.set(log.habitId, (days = new Map()));
    days.set(log.date, (days.get(log.date) ?? 0) + log.amount);
  }
  indexCache.set(logs, index);
  return index;
}

/** The rule in force on a day. Days before the first rule use the first one. */
export function ruleOn(habit: Habit, date: ISODate): HabitRule {
  let current = habit.rules[0]!;
  for (const rule of habit.rules) {
    if (rule.from <= date) current = rule;
  }
  return current;
}

/** The first day that counts: creation, or an earlier day the user filled in. */
export function firstDay(habit: Habit, index: LogIndex): ISODate {
  let first = habit.createdOn;
  for (const date of index.get(habit.id)?.keys() ?? []) {
    if (date < first) first = date;
  }
  return first;
}

export const isDue = (habit: Habit, date: ISODate): boolean =>
  ruleOn(habit, date).days.includes(weekdayIndex(date));

export interface Progress {
  amount: number;
  target: number;
  /** 0 to 1. */
  ratio: number;
  done: boolean;
}

export function progressOn(habit: Habit, date: ISODate, index: LogIndex): Progress {
  const amount = index.get(habit.id)?.get(date) ?? 0;
  const { target } = ruleOn(habit, date);
  return { amount, target, ratio: Math.min(amount / target, 1), done: amount >= target };
}

/** Habits asked for on a day, in the user's order. */
export function dueHabits(state: AppState, date: ISODate): Habit[] {
  return state.habits
    .filter((habit) => !habit.archived && isDue(habit, date))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function sumBetween(habitId: string, from: ISODate, to: ISODate, index: LogIndex): number {
  let total = 0;
  for (const [date, amount] of index.get(habitId) ?? []) {
    if (date >= from && date <= to) total += amount;
  }
  return total;
}

const sameDays = (a: number[], b: number[]) => a.length === b.length && a.every((day, i) => day === b[i]);

/** Applies a change from `rule.from` on, leaving earlier days alone. */
export function withRule(rules: HabitRule[], rule: HabitRule): HabitRule[] {
  const last = rules.at(-1);
  if (last && last.target === rule.target && sameDays(last.days, rule.days)) return rules;
  return [...rules.filter((existing) => existing.from < rule.from), rule];
}

export function createHabit(draft: HabitDraft, date: ISODate, order: number, id = newId()): Habit {
  const { days, target, ...rest } = draft;
  return {
    ...rest,
    id,
    rules: [{ from: date, days, target }],
    createdOn: date,
    archived: false,
    order,
    updatedAt: new Date().toISOString(),
  };
}

export function editHabit(habit: Habit, draft: HabitDraft, date: ISODate): Habit {
  return {
    ...habit,
    name: draft.name,
    color: draft.color,
    timeOfDay: draft.timeOfDay,
    unit: draft.unit,
    rules: withRule(habit.rules, { from: date, days: draft.days, target: draft.target }),
    updatedAt: new Date().toISOString(),
  };
}

export function readingHabit(date: ISODate): Habit {
  return createHabit(
    {
      name: 'Reading',
      kind: 'reading',
      color: 'marigold',
      timeOfDay: 'anytime',
      unit: 'min',
      days: EVERY_DAY,
      target: 30,
    },
    date,
    0,
    READING_ID,
  );
}

/** How much one tap adds. */
export const tapAmount = (habit: Habit): number => (isTimed(habit) ? 15 : 1);

export function formatMinutes(minutes: number): string {
  const whole = Math.round(minutes);
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export const formatAmount = (habit: Habit, amount: number): string =>
  isTimed(habit) ? formatMinutes(amount) : `${amount} ${habit.unit}`.trim();

/** "3 of 8 glasses", "10 of 30 min", or "45 min of 1 h 30 min" once hours are involved. */
export function formatProgress(habit: Habit, { amount, target }: { amount: number; target: number }): string {
  if (isTimed(habit) && (amount >= 60 || target >= 60)) {
    return `${formatMinutes(amount)} of ${formatMinutes(target)}`;
  }
  return `${amount} of ${formatAmount(habit, target)}`;
}
