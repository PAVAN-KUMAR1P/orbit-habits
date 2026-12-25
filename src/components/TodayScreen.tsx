import { useState } from 'react';
import { TIME_LABELS } from '../lib/colors';
import { dueHabits, EVERY_DAY, indexLogs, progressOn, READING_ID, TIMES_OF_DAY } from '../lib/habits';
import type { AppState, HabitDraft, ISODate } from '../types';
import { HabitForm } from './HabitForm';
import { HabitRow } from './HabitRow';
import { Icon } from './icons';
import { ReadingCard } from './ReadingCard';
import { SystemView } from './SystemView';

const IDEAS: HabitDraft[] = [
  { name: 'Drink water', kind: 'quantity', color: 'lagoon', timeOfDay: 'anytime', unit: 'glasses', days: EVERY_DAY, target: 8 },
  { name: 'Morning stretch', kind: 'binary', color: 'coral', timeOfDay: 'morning', unit: '', days: EVERY_DAY, target: 1 },
  { name: 'Work out', kind: 'duration', color: 'leaf', timeOfDay: 'afternoon', unit: 'min', days: EVERY_DAY, target: 30 },
  { name: 'Plan tomorrow', kind: 'binary', color: 'plum', timeOfDay: 'evening', unit: '', days: EVERY_DAY, target: 1 },
];

export function TodayScreen({ state, today }: { state: AppState; today: ISODate }) {
  const [isAdding, setIsAdding] = useState(false);
  const index = indexLogs(state.logs);
  const due = dueHabits(state, today);
  const ideas = IDEAS.filter((idea) => !state.habits.some((habit) => habit.name === idea.name));
  // Reading and up to three others: still worth suggesting something for the empty places.
  const offered = state.habits.length <= 4 ? ideas.slice(0, 5 - Math.min(due.length, 5)) : [];
  const groups = TIMES_OF_DAY.map((time) => ({
    time,
    habits: due.filter((habit) => habit.timeOfDay === time && habit.id !== READING_ID),
  })).filter((group) => group.habits.length > 0);

  return (
    <main>
      <SystemView state={state} today={today} due={due} ideas={offered} onNew={() => setIsAdding(true)} />

      {/* Lets taps through to the planets until the deck slides over them. */}
      <div className="pointer-events-none relative">
        <div className="h-(--hero)" aria-hidden="true" />
        <div className="hull arrive pointer-events-auto min-h-[70svh] px-5 pt-4 pb-50">
          {due.some((habit) => habit.id === READING_ID) && <ReadingCard state={state} today={today} />}

          {groups.map((group) => (
            <section key={group.time} aria-labelledby={`group-${group.time}`} className="mt-9">
              <h2 id={`group-${group.time}`} className="heading mb-1.5 flex items-baseline justify-between">
                {TIME_LABELS[group.time]}
                <span className="text-lg font-medium text-muted tabular-nums">
                  {group.habits.filter((habit) => progressOn(habit, today, index).done).length} of {group.habits.length}
                </span>
              </h2>
              <ul className="grid gap-1">
                {group.habits.map((habit) => (
                  <HabitRow key={habit.id} state={state} habit={habit} today={today} />
                ))}
              </ul>
            </section>
          ))}

          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="press btn-quiet mt-9 flex min-h-14 w-full items-center justify-center gap-2"
          >
            <Icon name="plus" />
            Add habit
          </button>
        </div>
      </div>

      {isAdding && <HabitForm today={today} onClose={() => setIsAdding(false)} />}
    </main>
  );
}
