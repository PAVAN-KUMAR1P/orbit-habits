import { pathTo } from '../hooks/useRoute';
import { COLOR_HEX } from '../lib/colors';
import { formatProgress, READING_ID } from '../lib/habits';
import { getWidgetSnapshot } from '../lib/storage';
import type { AppState, ISODate } from '../types';
import { TapButton } from './HabitRow';
import { PlanetImage } from './Planet';
import { ProgressRing } from './ProgressRing';
import { ScreenHeader } from './ScreenHeader';

interface WidgetProps {
  state: AppState;
  today: ISODate;
}

/**
 * The home screen widget, inside the app. Everything it shows comes from
 * getWidgetSnapshot(), so a native widget fed the same JSON will match it.
 */
export function CompactWidget({ state, today }: WidgetProps) {
  const snapshot = getWidgetSnapshot(state, today);
  const habitOf = (id: string) => state.habits.find((habit) => habit.id === id)!;
  const { reading } = snapshot;
  const readingHabit = habitOf(reading.habitId);

  return (
    <section aria-label="Compact widget" className="card rounded-[2rem] bg-surface p-5">
      <div className="flex items-center gap-4">
        <ProgressRing value={reading.progress} size={96} thickness={10} color={COLOR_HEX[readingHabit.color]}>
          <span className="display block text-[2.1rem] tabular-nums">{reading.minutesToday}</span>
          <span className="block text-[0.9375rem] text-muted">of {reading.targetMinutes}</span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <h2 className="heading">{readingHabit.name}</h2>
          <p className="text-muted">
            {snapshot.summary.done} of {snapshot.summary.due} done today
          </p>
        </div>
        <PlanetImage color={readingHabit.color} hasRing light={reading.progress} className="-mr-2 size-19" />
      </div>

      <ul className="mt-3 grid divide-y divide-line border-t border-line">
        <li className="flex items-center justify-between gap-3 py-1.5">
          <span className="min-w-0 truncate font-semibold">Read 15 minutes</span>
          <TapButton state={state} habit={habitOf(READING_ID)} today={today} />
        </li>
        {snapshot.habits.map((habit) => (
          <li key={habit.id} className="flex items-center justify-between gap-3 py-1.5">
            <span className="min-w-0">
              <span className="block truncate font-semibold">{habit.name}</span>
              {habit.kind !== 'binary' && (
                <span className="block text-[0.9375rem] text-muted">
                  {formatProgress(habitOf(habit.id), { amount: habit.amountToday, target: habit.target })}
                </span>
              )}
            </span>
            <TapButton state={state} habit={habitOf(habit.id)} today={today} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function WidgetScreen({ state, today }: WidgetProps) {
  return (
    <main className="arrive">
      <ScreenHeader title="Quick view" />
      <div className="px-4">
        <CompactWidget state={state} today={today} />
      </div>
      <p className="mx-4 mt-4 rounded-[1.5rem] bg-surface p-5 text-muted">
        Shows reading and the first three habits planned for today. To change which ones appear, open a{' '}
        <a href={pathTo('progress')} className="text-ink underline underline-offset-4">
          habit
        </a>{' '}
        and move it up.
      </p>
    </main>
  );
}
