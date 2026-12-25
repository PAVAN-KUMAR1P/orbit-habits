import { type FormEvent, useState } from 'react';
import { goTo, pathTo } from '../hooks/useRoute';
import { buzz } from '../lib/alert';
import { logAmount, setNote } from '../lib/changes';
import { COLOR_HEX } from '../lib/colors';
import { launchComet } from '../lib/comet';
import { monthStart, weekStart } from '../lib/dates';
import { formatMinutes, indexLogs, progressOn, READING_ID, sumBetween } from '../lib/habits';
import { store } from '../lib/store';
import { getStreak } from '../lib/streak';
import type { AppState, ISODate, LogEntry } from '../types';
import Counter from '../vendor/react-bits/Counter';
import { Icon } from './icons';
import { NoteFields } from './NoteFields';
import { PlanetImage } from './Planet';
import { Sheet } from './Sheet';

const QUICK_MINUTES = [5, 15, 30];

export function ReadingCard({ state, today }: { state: AppState; today: ISODate }) {
  const [noteFor, setNoteFor] = useState<LogEntry | null>(null);
  const habit = state.habits.find((item) => item.id === READING_ID);
  if (!habit) return null;

  const index = indexLogs(state.logs);
  const progress = progressOn(habit, today, index);
  const streak = getStreak(habit, index, today);
  const latest = state.logs.findLast((log) => log.habitId === READING_ID && log.date === today);

  function add(minutes: number, button: HTMLElement) {
    if (!store.dispatch(logAmount(habit!, minutes, today, 'quick'))) return;
    buzz();
    launchComet(button, COLOR_HEX[habit!.color]);
  }

  return (
    <section aria-labelledby="reading-title">
      <div className="flex items-center gap-3">
        <PlanetImage color={habit.color} hasRing light={progress.ratio} className="-ml-2 size-17" />
        <div className="min-w-0 flex-1">
          <h2 id="reading-title" className="heading">
            <a href={pathTo('habit', READING_ID)}>{habit.name}</a>
          </h2>
          <p className="text-muted">{streak.current > 0 ? `${streak.current} day streak` : 'No streak yet'}</p>
        </div>
        <p className="text-right">
          <span className="sr-only">{progress.amount}</span>
          <span className="display block" aria-hidden="true">
            <Counter value={progress.amount} fontSize="2.9rem" fontWeight={600} fade={0.05} motionBlur={false} intro={false} />
          </span>
          <span className="block text-muted">of {progress.target} min today</span>
        </p>
      </div>

      <div
        role="progressbar"
        aria-label="Reading today"
        aria-valuemin={0}
        aria-valuemax={progress.target}
        aria-valuenow={Math.min(progress.amount, progress.target)}
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-raised"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-700 ease-out ${progress.done ? 'bg-done' : 'bg-accent'}`}
          style={{ width: `${progress.ratio * 100}%` }}
        />
      </div>

      <div className="mt-3.5 grid grid-cols-[1fr_1fr_1fr_1.5fr] gap-2">
        {QUICK_MINUTES.map((minutes) => (
          <button
            key={minutes}
            type="button"
            onClick={(event) => add(minutes, event.currentTarget)}
            aria-label={`Add ${minutes} minutes of reading`}
            className="press btn-quiet px-0 tabular-nums"
          >
            +{minutes}m
          </button>
        ))}
        <button
          type="button"
          onClick={() => goTo('focus', READING_ID)}
          className="press flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-accent font-semibold text-on-accent"
        >
          <Icon name="play" size={18} />
          Focus
        </button>
      </div>

      <dl className="mt-5 flex items-end gap-7">
        <Total label="This week" minutes={sumBetween(READING_ID, weekStart(today), today, index)} />
        <Total label="This month" minutes={sumBetween(READING_ID, monthStart(today), today, index)} />
        {latest && (
          <button
            type="button"
            onClick={() => setNoteFor(latest)}
            className="ml-auto min-h-11 max-w-36 truncate font-semibold underline decoration-edge underline-offset-4"
          >
            {latest.note?.book ?? (latest.note ? 'Edit note' : 'Add book')}
          </button>
        )}
      </dl>

      {noteFor && (
        <NoteSheet log={noteFor} lastBook={state.settings.lastBook} onClose={() => setNoteFor(null)} />
      )}
    </section>
  );
}

function Total({ label, minutes }: { label: string; minutes: number }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold tabular-nums">{formatMinutes(minutes)}</dd>
    </div>
  );
}

function NoteSheet({ log, lastBook, onClose }: { log: LogEntry; lastBook: string; onClose: () => void }) {
  const [book, setBook] = useState(log.note?.book ?? lastBook);
  const [pages, setPages] = useState(log.note?.pages?.toString() ?? '');

  function save(event: FormEvent) {
    event.preventDefault();
    store.dispatch(setNote(log.id, { book, pages: Number(pages) }));
    onClose();
  }

  return (
    <Sheet title="What did you read?" onClose={onClose}>
      <form onSubmit={save} className="grid gap-5">
        <NoteFields book={book} pages={pages} onBook={setBook} onPages={setPages} />
        <button type="submit" className="press btn-primary">
          Save note
        </button>
      </form>
    </Sheet>
  );
}
