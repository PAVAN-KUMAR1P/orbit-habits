import { type KeyboardEvent, useEffect, useRef } from 'react';
import { addDays, formatDate, weekStart } from '../lib/dates';
import type { ISODate } from '../types';

const WEEKS = 17;
/** Like stars on a chart: a fuller day is both larger and brighter. Level 0 is an empty day. */
const STRENGTH = [0, 40, 60, 80, 100];
const SIZE = [40, 56, 70, 84, 100];

export interface HeatmapDay {
  /** 0 to 1, or null when nothing was due. */
  ratio: number | null;
  label: string;
}

interface HeatmapProps {
  today: ISODate;
  color: string;
  getDay: (date: ISODate) => HeatmapDay;
  /** With these two, days can be picked. Without them the map is one labelled picture. */
  selected?: ISODate;
  onSelect?: (date: ISODate) => void;
  summary: string;
}

const levelOf = (ratio: number) => (ratio <= 0 ? 0 : ratio >= 1 ? 4 : Math.min(3, Math.floor(ratio * 3) + 1));

const fill = (color: string, level: number) =>
  `color-mix(in oklab, ${color} ${STRENGTH[level]}%, var(--color-raised))`;

export function Heatmap({ today, color, getDay, selected, onSelect, summary }: HeatmapProps) {
  const first = addDays(weekStart(today), -(WEEKS - 1) * 7);
  const weeks = Array.from({ length: WEEKS }, (_, week) => addDays(first, week * 7));
  const days = Array.from({ length: WEEKS * 7 }, (_, i) => addDays(first, i));
  const selectedRef = useRef<HTMLButtonElement>(null);
  const shouldFocus = useRef(false);

  useEffect(() => {
    if (shouldFocus.current) selectedRef.current?.focus();
    shouldFocus.current = false;
  }, [selected]);

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[event.key];
    if (!step || !selected) return;
    event.preventDefault();
    const next = addDays(selected, step);
    if (next < first || next > today) return;
    shouldFocus.current = true;
    onSelect?.(next);
  }

  const columns = { gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` };

  return (
    <div>
      <div className="mb-2 grid h-5 gap-[3px] text-[0.9375rem] text-muted" style={columns} aria-hidden="true">
        {weeks.map((week, i) => {
          const month = week.slice(0, 7);
          const isNewMonth = i === 0 ? weeks[2]?.slice(0, 7) === month : weeks[i - 1]!.slice(0, 7) !== month;
          return (
            <span key={week} className="overflow-visible whitespace-nowrap">
              {isNewMonth && i < WEEKS - 1 && formatDate(week, { month: 'short' })}
            </span>
          );
        })}
      </div>

      <div
        role={onSelect ? 'group' : 'img'}
        aria-label={summary}
        onKeyDown={onSelect && onKeyDown}
        className="grid grid-flow-col grid-rows-7 gap-[3px]"
        style={columns}
      >
        {days.map((date) => {
          if (date > today) return <span key={date} className="aspect-square" />;
          const { ratio, label } = getDay(date);
          const level = ratio === null ? -1 : levelOf(ratio);
          const name = `${formatDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}: ${label}`;
          const star = (
            <span
              className={`block rounded-full transition-[scale] duration-200 group-hover:scale-140 ${level < 0 ? 'border border-edge' : ''}`}
              style={{ width: `${SIZE[level] ?? 26}%`, height: `${SIZE[level] ?? 26}%`, ...(level >= 0 && { background: fill(color, level) }) }}
            />
          );
          const look = {
            className: `group grid aspect-square w-full place-items-center rounded-full ${
              date === selected ? 'outline-2 outline-offset-1 outline-ink' : ''
            }`,
            title: name,
          };
          return onSelect ? (
            <button
              key={date}
              type="button"
              ref={date === selected ? selectedRef : undefined}
              tabIndex={date === selected ? 0 : -1}
              aria-label={name}
              aria-pressed={date === selected}
              onClick={() => onSelect(date)}
              {...look}
            >
              {star}
            </button>
          ) : (
            <span key={date} {...look}>
              {star}
            </span>
          );
        })}
      </div>

      <div className="mt-4 flex items-center gap-1.5 text-muted" aria-hidden="true">
        None
        {STRENGTH.map((_, level) => (
          <span key={level} className="grid size-4 place-items-center">
            <span className="rounded-full" style={{ width: `${SIZE[level]}%`, height: `${SIZE[level]}%`, background: fill(color, level) }} />
          </span>
        ))}
        All
        <span className="ml-auto size-1.5 rounded-full border border-edge" />
        Not planned
      </div>
    </div>
  );
}
