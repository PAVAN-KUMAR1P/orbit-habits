import type { Habit, ISODate } from '../types';
import { addDays } from './dates';
import { firstDay, isDue, type LogIndex, progressOn } from './habits';

export interface Streak {
  /** Completed days since the last reset. */
  current: number;
  best: number;
  /** The last due day was missed, so missing the next one resets the streak. */
  onGrace: boolean;
}

/**
 * "Never miss twice". One missed due day is forgiven: it adds nothing but the
 * streak survives. A second missed due day in a row resets it to zero.
 * Days that are not due are skipped, and today cannot count as missed yet.
 */
export function getStreak(habit: Habit, index: LogIndex, today: ISODate): Streak {
  let current = 0;
  let best = 0;
  let missedInARow = 0;

  for (let date = firstDay(habit, index); date <= today; date = addDays(date, 1)) {
    if (!isDue(habit, date)) continue;

    if (progressOn(habit, date, index).done) {
      current += 1;
      missedInARow = 0;
      best = Math.max(best, current);
    } else if (date !== today) {
      missedInARow += 1;
      if (missedInARow >= 2) current = 0;
    }
  }

  return { current, best, onGrace: missedInARow === 1 && current > 0 };
}

/**
 * Share of due days completed in the last `days` days, 0 to 100. Today counts
 * once it is done. Null when nothing was due yet.
 */
export function getConsistency(
  habit: Habit,
  index: LogIndex,
  today: ISODate,
  days = 30,
): number | null {
  const windowStart = addDays(today, -(days - 1));
  const start = firstDay(habit, index);
  let due = 0;
  let done = 0;

  for (let date = start > windowStart ? start : windowStart; date <= today; date = addDays(date, 1)) {
    if (!isDue(habit, date)) continue;
    const isDone = progressOn(habit, date, index).done;
    if (date === today && !isDone) continue;
    due += 1;
    if (isDone) done += 1;
  }

  return due === 0 ? null : Math.round((done / due) * 100);
}
