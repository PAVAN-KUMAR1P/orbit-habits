// Plain-date math adapted from streaky-todo (MIT, see NOTICE.md).
// Dates are compared as strings and shifted in UTC, so daylight saving cannot skip a day.
import type { ISODate } from '../types';

const MS_PER_DAY = 86_400_000;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const toUtc = (date: ISODate): number => Date.parse(`${date}T00:00:00Z`);
const fromUtc = (ms: number): ISODate => new Date(ms).toISOString().slice(0, 10);

export function isISODate(value: unknown): value is ISODate {
  if (typeof value !== 'string' || !ISO_PATTERN.test(value) || value < '2000-01-01') return false;
  const ms = toUtc(value);
  return !Number.isNaN(ms) && fromUtc(ms) === value;
}

/** The calendar day on the user's own clock. */
export function toISODate(date: Date): ISODate {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export const today = (): ISODate => toISODate(new Date());

export const addDays = (date: ISODate, days: number): ISODate => fromUtc(toUtc(date) + days * MS_PER_DAY);

export const diffDays = (from: ISODate, to: ISODate): number =>
  Math.round((toUtc(to) - toUtc(from)) / MS_PER_DAY);

/** Monday is 0, Sunday is 6. */
export const weekdayIndex = (date: ISODate): number => (new Date(toUtc(date)).getUTCDay() + 6) % 7;

export const weekStart = (date: ISODate): ISODate => addDays(date, -weekdayIndex(date));

export const monthStart = (date: ISODate): ISODate => `${date.slice(0, 8)}01`;

export function formatDate(date: ISODate, options: Intl.DateTimeFormatOptions): string {
  return new Date(toUtc(date)).toLocaleDateString(undefined, { ...options, timeZone: 'UTC' });
}
