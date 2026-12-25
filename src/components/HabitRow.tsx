import { pathTo } from '../hooks/useRoute';
import { buzz } from '../lib/alert';
import { oneTap } from '../lib/changes';
import { COLOR_HEX } from '../lib/colors';
import { launchComet } from '../lib/comet';
import { formatAmount, formatProgress, indexLogs, isTimed, progressOn, tapAmount } from '../lib/habits';
import { store } from '../lib/store';
import { getStreak } from '../lib/streak';
import type { AppState, Habit, ISODate } from '../types';
import ClickSpark from '../vendor/react-bits/ClickSpark';
import { Icon } from './icons';
import { Planet } from './Planet';

interface HabitRowProps {
  state: AppState;
  habit: Habit;
  today: ISODate;
}

export function HabitRow({ state, habit, today }: HabitRowProps) {
  const index = indexLogs(state.logs);
  const progress = progressOn(habit, today, index);
  const streak = getStreak(habit, index, today);
  const isAtRisk = streak.onGrace && !progress.done;

  return (
    <li className="flex items-center gap-1.5">
      <a href={pathTo('habit', habit.id)} className="press flex min-w-0 flex-1 items-center gap-3.5 rounded-2xl py-2">
        <Planet color={habit.color} ratio={progress.ratio} done={progress.done} size={60} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-semibold">{habit.name}</span>
          <span className="block leading-snug text-muted">
            {isAtRisk
              ? 'Missed last time. Do it today to keep your streak.'
              : [
                  habit.kind !== 'binary' && formatProgress(habit, progress),
                  streak.current > 0 && `${streak.current} day streak`,
                ]
                  .filter(Boolean)
                  .join(', ') || 'Not done yet'}
          </span>
        </span>
      </a>
      {isTimed(habit) && (
        <a
          href={pathTo('focus', habit.id)}
          aria-label={`Focus on ${habit.name}`}
          className="press grid size-12 shrink-0 place-items-center rounded-full text-muted"
        >
          <Icon name="play" />
        </a>
      )}
      <TapButton state={state} habit={habit} today={today} />
    </li>
  );
}

/** The one-tap control, shared by the list and the quick view. */
export function TapButton({ state, habit, today }: HabitRowProps) {
  const progress = progressOn(habit, today, indexLogs(state.logs));
  const isBinary = habit.kind === 'binary';
  const step = tapAmount(habit);
  const willFinish = !progress.done && progress.amount + (isBinary ? progress.target : step) >= progress.target;

  function tap(button: HTMLElement) {
    if (!store.dispatch(oneTap(state, habit, today))) return;
    buzz(willFinish ? [15, 30, 25] : 12);
    if (!progress.done) launchComet(button, COLOR_HEX[habit.color]);
  }

  return (
    <div className="h-12 w-14 shrink-0">
      <ClickSpark
        disabled={!willFinish}
        sparkColor={[COLOR_HEX[habit.color], '#ffffff', '#ffb562']}
        sparkCount={12}
        sparkRadius={38}
        sparkSize={10}
        sparkWidth={2.5}
        duration={480}
      >
        <button
          type="button"
          onClick={(event) => tap(event.currentTarget)}
          aria-label={isBinary ? habit.name : `Add ${formatAmount(habit, step)} to ${habit.name}`}
          {...(isBinary && { 'aria-pressed': progress.done })}
          className={`press grid h-12 w-14 place-items-center rounded-full font-semibold tabular-nums ${
            progress.done && isBinary ? 'bg-done text-white' : isBinary ? 'border-2 border-edge' : 'bg-raised'
          }`}
        >
          {isBinary ? progress.done && <Icon name="check" className="animate-pop" /> : `+${step}`}
        </button>
      </ClickSpark>
    </div>
  );
}
