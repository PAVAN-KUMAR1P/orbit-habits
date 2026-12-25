import { useState } from 'react';
import { goTo } from '../hooks/useRoute';
import { buzz } from '../lib/alert';
import { deleteHabit, moveHabit, setAmount, setArchived, toggleDone } from '../lib/changes';
import { COLOR_HEX } from '../lib/colors';
import { addDays, formatDate } from '../lib/dates';
import { formatAmount, indexLogs, isDue, isTimed, progressOn, READING_ID } from '../lib/habits';
import { store } from '../lib/store';
import { getConsistency, getStreak } from '../lib/streak';
import type { AppState, Habit, ISODate } from '../types';
import SloshGauge from '../vendor/react-bits/SloshGauge';
import { HabitForm } from './HabitForm';
import { Heatmap } from './Heatmap';
import { Icon } from './icons';
import { PlanetImage } from './Planet';
import { Sheet } from './Sheet';
import { useIsWorldReady, WorldAnchor } from './World';

interface HabitDetailProps {
  state: AppState;
  habit: Habit;
  today: ISODate;
}

export function HabitDetail({ state, habit, today }: HabitDetailProps) {
  const isReady = useIsWorldReady();
  const [selected, setSelected] = useState(today);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const index = indexLogs(state.logs);
  const streak = getStreak(habit, index, today);
  const consistency = getConsistency(habit, index, today);
  // The app can stay open past midnight, which would leave a stale "tomorrow" out of reach.
  const day = selected > today ? today : selected;
  const visible = state.habits.filter((item) => !item.archived).sort((a, b) => a.order - b.order);
  const position = visible.findIndex((item) => item.id === habit.id);
  const isReading = habit.id === READING_ID;

  return (
    <main>
      <header className="relative flex h-72 flex-col justify-between overflow-x-clip px-5 pt-4 pb-6">
        <div className="relative z-10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? window.history.back() : goTo('today'))}
            aria-label="Back"
            className="press grid size-12 place-items-center rounded-full bg-surface"
          >
            <Icon name="back" />
          </button>
          <button type="button" onClick={() => setIsEditing(true)} className="press btn-quiet bg-surface">
            Edit
          </button>
        </div>
        <WorldAnchor
          fit="planet"
          planetId={habit.id}
          aria-hidden="true"
          className="absolute top-9 -right-9 grid size-60 place-items-center"
        >
          {!isReady && <PlanetImage color={habit.color} hasRing={isReading} light={0.9} className="w-full" />}
        </WorldAnchor>
        <h1 className="display on-sky relative max-w-[70%] text-[3.4rem] break-words">{habit.name}</h1>
      </header>

      <div className="hull arrive min-h-svh px-5 pt-6 pb-50">
      <dl className="grid grid-cols-3">
        <Stat label="Streak" value={String(streak.current)} />
        <Stat label="Best" value={String(streak.best)} />
        <Stat label="30 days" value={consistency === null ? 'New' : `${consistency}%`} />
      </dl>
      <p className="mt-3 text-muted">
        {streak.onGrace
          ? 'You missed one day. Your streak is safe if you do the next one.'
          : 'Miss one day and your streak stays. Miss two in a row and it starts again.'}
      </p>

      <section aria-labelledby="history-title" className="mt-9">
        <h2 id="history-title" className="heading mb-3">
          History
        </h2>
        <Heatmap
          today={today}
          color={COLOR_HEX[habit.color]}
          selected={day}
          onSelect={setSelected}
          summary={`${habit.name}, last 17 weeks. Use the arrow keys to pick a day.`}
          getDay={(date) => {
            const progress = progressOn(habit, date, index);
            if (progress.amount === 0 && !isDue(habit, date)) return { ratio: null, label: 'not planned' };
            return {
              ratio: progress.ratio,
              label: progress.done ? 'done' : progress.amount > 0 ? formatAmount(habit, progress.amount) : 'not done',
            };
          }}
        />
        <DayEditor state={state} habit={habit} date={day} today={today} onDate={setSelected} />
      </section>

      {isReading && <Sessions state={state} />}

      {!habit.archived && visible.length > 1 && (
        <div className="mt-9 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={position <= 0}
            onClick={() => store.dispatch(moveHabit(visible, habit.id, -1))}
            className="press btn-quiet flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <Icon name="up" size={18} /> Move up
          </button>
          <button
            type="button"
            disabled={position === visible.length - 1}
            onClick={() => store.dispatch(moveHabit(visible, habit.id, 1))}
            className="press btn-quiet flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <Icon name="down" size={18} /> Move down
          </button>
        </div>
      )}

      <div className={`mt-2 grid gap-2 ${isReading ? '' : 'grid-cols-2'}`}>
        <button
          type="button"
          onClick={() => store.dispatch(setArchived(state, habit, !habit.archived, today))}
          className="press btn-quiet"
        >
          {habit.archived ? 'Restore' : 'Archive'}
        </button>
        {!isReading && (
          <button type="button" onClick={() => setIsDeleting(true)} className="press btn-quiet text-danger">
            Delete
          </button>
        )}
      </div>

      </div>

      {isEditing && <HabitForm habit={habit} today={today} onClose={() => setIsEditing(false)} />}
      {isDeleting && (
        <Sheet title={`Delete ${habit.name}?`} onClose={() => setIsDeleting(false)}>
          <p className="mb-5 text-muted">
            This also deletes its history. Archive it instead to hide it and keep the history.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setIsDeleting(false)} className="press btn-quiet min-h-14">
              Keep it
            </button>
            <button
              type="button"
              onClick={() => {
                store.dispatch(deleteHabit(state, habit));
                goTo('today');
              }}
              className="press min-h-14 rounded-full bg-danger font-semibold text-surface"
            >
              Delete habit
            </button>
          </div>
        </Sheet>
      )}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-muted">{label}</dt>
      <dd className="display text-[2.9rem] tabular-nums">{value}</dd>
    </div>
  );
}

interface DayEditorProps extends HabitDetailProps {
  date: ISODate;
  onDate: (date: ISODate) => void;
}

function DayEditor({ state, habit, date, today, onDate }: DayEditorProps) {
  const progress = progressOn(habit, date, indexLogs(state.logs));
  const step = isTimed(habit) ? 5 : 1;

  function set(amount: number) {
    if (store.dispatch(setAmount(state, habit, date, Math.max(0, amount)))) buzz();
  }

  return (
    <div className="mt-5 grid gap-3 border-t border-line pt-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => onDate(addDays(date, -1))}
          aria-label="Earlier day"
          className="press grid size-12 place-items-center rounded-full"
        >
          <Icon name="back" />
        </button>
        <p aria-live="polite" className="text-lg font-semibold">
          {date === today ? 'Today' : formatDate(date, { weekday: 'long', day: 'numeric', month: 'short' })}
        </p>
        <button
          type="button"
          disabled={date === today}
          onClick={() => onDate(addDays(date, 1))}
          aria-label="Later day"
          className="press grid size-12 rotate-180 place-items-center rounded-full disabled:opacity-30"
        >
          <Icon name="back" />
        </button>
      </div>

      {habit.kind === 'binary' ? (
        <button
          type="button"
          aria-pressed={progress.done}
          onClick={() => {
            if (store.dispatch(toggleDone(state, habit, date))) buzz();
          }}
          className="press btn-quiet flex items-center justify-center gap-2 aria-pressed:bg-done aria-pressed:text-white"
        >
          {progress.done && <Icon name="check" size={18} />}
          {progress.done ? 'Done' : 'Mark as done'}
        </button>
      ) : (
        <div className="flex items-center justify-between gap-3">
          {habit.kind === 'quantity' && (
            <SloshGauge
              key={date}
              value={progress.ratio * 100}
              interactive={false}
              showValue={false}
              ariaLabel={`${habit.name}: ${formatAmount(habit, progress.amount)}`}
              liquidColor={COLOR_HEX[habit.color]}
              glassColor="var(--color-raised)"
              width={64}
              height={92}
              radius={24}
              ticks={0}
            />
          )}
          <button
            type="button"
            disabled={progress.amount === 0}
            onClick={() => set(progress.amount - step)}
            aria-label={`Remove ${formatAmount(habit, step)}`}
            className="press btn-quiet grid w-16 place-items-center disabled:opacity-40"
          >
            <Icon name="minus" />
          </button>
          <p aria-live="polite" className="text-center text-lg font-semibold">
            {formatAmount(habit, progress.amount)}
            <span className="block font-normal text-muted">of {formatAmount(habit, progress.target)}</span>
          </p>
          <button
            type="button"
            onClick={() => set(progress.amount + step)}
            aria-label={`Add ${formatAmount(habit, step)}`}
            className="press btn-quiet grid w-16 place-items-center"
          >
            <Icon name="plus" />
          </button>
        </div>
      )}
    </div>
  );
}

/** The latest reading entries that carry a note. Older entries without one are normal and simply left out. */
function Sessions({ state }: { state: AppState }) {
  const sessions = state.logs
    .filter((log) => log.habitId === READING_ID && log.note)
    .sort((a, b) => b.date.localeCompare(a.date) || b.loggedAt.localeCompare(a.loggedAt))
    .slice(0, 10);
  if (sessions.length === 0) return null;

  return (
    <section className="mt-9">
      <h2 className="heading mb-1">What you read</h2>
      <ul className="divide-y divide-line">
        {sessions.map((log) => (
          <li key={log.id} className="flex justify-between gap-4 py-3">
            <span className="min-w-0">
              <span className="block truncate font-semibold">{log.note?.book ?? 'No title'}</span>
              <span className="text-muted">
                {formatDate(log.date, { day: 'numeric', month: 'short' })}
                {log.note?.pages ? `, ${log.note.pages} pages` : ''}
              </span>
            </span>
            <span className="shrink-0 tabular-nums">{log.amount} min</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
