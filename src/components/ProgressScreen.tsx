import { pathTo } from '../hooks/useRoute';
import { addDays, formatDate, weekStart } from '../lib/dates';
import { dueHabits, EVERY_DAY, firstDay, indexLogs, isDue, progressOn, READING_ID } from '../lib/habits';
import { getConsistency, getStreak } from '../lib/streak';
import type { AppState, ISODate } from '../types';
import { Heatmap, type HeatmapDay } from './Heatmap';
import { Icon } from './icons';
import { PlanetImage } from './Planet';
import { ScreenHeader } from './ScreenHeader';

export function ProgressScreen({ state, today }: { state: AppState; today: ISODate }) {
  const index = indexLogs(state.logs);
  const habits = state.habits.filter((habit) => !habit.archived).sort((a, b) => a.order - b.order);
  const due = dueHabits(state, today);
  const done = due.filter((habit) => progressOn(habit, today, index).done).length;
  const monday = weekStart(today);
  const week = EVERY_DAY.map((day) => addDays(monday, day));

  function getDay(date: ISODate): HeatmapDay {
    // Archived habits still count on the days they were active.
    const planned = state.habits.filter((habit) => date >= firstDay(habit, index) && isDue(habit, date));
    if (planned.length === 0) return { ratio: null, label: 'nothing planned' };
    const finished = planned.filter((habit) => progressOn(habit, date, index).done).length;
    return { ratio: finished / planned.length, label: `${finished} of ${planned.length} done` };
  }

  return (
    <main>
      <ScreenHeader title="Progress" />
      <div className="hull arrive min-h-svh px-5 pt-7 pb-50">
        <section>
          <h2 className="heading flex justify-between">
            Done today
            <span className="tabular-nums">
              {done} of {due.length}
            </span>
          </h2>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-raised">
            <div
              className="h-full rounded-full bg-done transition-[width] duration-500 ease-out"
              style={{ width: `${due.length === 0 ? 0 : (done / due.length) * 100}%` }}
            />
          </div>
        </section>

        <section className="mt-10">
          <table className="w-full table-fixed">
            <caption className="heading mb-3 text-left">This week</caption>
            <thead>
              <tr className="text-muted">
                <th scope="col" className="w-[36%]">
                  <span className="sr-only">Habit</span>
                </th>
                {week.map((date) => (
                  <th
                    key={date}
                    scope="col"
                    aria-label={formatDate(date, { weekday: 'long' })}
                    className={`pb-2 font-medium ${date === today ? 'text-ink' : ''}`}
                  >
                    {formatDate(date, { weekday: 'narrow' })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {habits.map((habit) => (
                <tr key={habit.id}>
                  <th scope="row" className="py-1.5 pr-2 text-left leading-tight font-medium break-words">
                    {habit.name}
                  </th>
                  {week.map((date) => {
                    const isPlanned = isDue(habit, date) && date >= firstDay(habit, index);
                    const progress = progressOn(habit, date, index);
                    const status = progress.done
                      ? 'Done'
                      : !isPlanned
                        ? 'Not planned'
                        : date >= today
                          ? 'To do'
                          : 'Missed';
                    return (
                      <td key={date} className="p-[3px]">
                        <span
                          className={`mx-auto grid aspect-square max-w-7 place-items-center rounded-full transition-[scale] duration-200 hover:scale-120 ${
                            progress.done ? 'bg-done text-white' : isPlanned ? 'border-2 border-edge' : ''
                          }`}
                        >
                          {progress.done && <Icon name="check" size={15} />}
                          {!progress.done && !isPlanned && <span className="size-1 rounded-full bg-edge" />}
                          <span className="sr-only">{status}</span>
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="mt-10">
          <h2 className="heading mb-3">Star chart, last 17 weeks</h2>
          <Heatmap
            today={today}
            color="var(--color-accent)"
            getDay={getDay}
            summary="Share of planned habits completed each day for the last 17 weeks"
          />
        </section>

        <section className="mt-10">
          <h2 className="heading mb-1">Streaks</h2>
          <ul className="divide-y divide-line">
            {habits.map((habit) => {
              const streak = getStreak(habit, index, today);
              const consistency = getConsistency(habit, index, today);
              return (
                <li key={habit.id}>
                  <a href={pathTo('habit', habit.id)} className="press flex items-center gap-3.5 rounded-2xl py-3">
                    <span className="grid size-13 shrink-0 place-items-center">
                      <PlanetImage
                        color={habit.color}
                        hasRing={habit.id === READING_ID}
                        light={(consistency ?? 0) / 100}
                        className={habit.id === READING_ID ? 'w-15 max-w-none' : 'w-10'}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-lg font-semibold">{habit.name}</span>
                      <span className="block text-muted">
                        {streak.best === 0 ? 'No streak yet' : `${streak.current} day streak, best ${streak.best}`}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="display block text-3xl tabular-nums">
                        {consistency === null ? 'New' : `${consistency}%`}
                      </span>
                      <span className="block text-[0.9375rem] text-muted">30 days</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}
