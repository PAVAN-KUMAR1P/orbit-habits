import { useEffect, useLayoutEffect } from 'react';
import { BottomBar } from './components/BottomBar';
import { WidgetScreen } from './components/CompactWidget';
import { FocusMode } from './components/FocusMode';
import { HabitDetail } from './components/HabitDetail';
import { ProgressScreen } from './components/ProgressScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { TodayScreen } from './components/TodayScreen';
import { type HabitLight, World } from './components/World';
import { useMediaQuery } from './hooks/useMediaQuery';
import { type Route, useRoute } from './hooks/useRoute';
import { useAppState } from './hooks/useStore';
import { useTilt } from './hooks/useTilt';
import { useToday } from './hooks/useToday';
import { dueHabits, indexLogs, type LogIndex, progressOn, READING_ID } from './lib/habits';
import { applyLook } from './lib/theme';
import type { AppState, Habit, ISODate } from './types';

export function App() {
  const state = useAppState();
  const today = useToday();
  const route = useRoute();
  const hasLogs = state.logs.length > 0;

  const prefersLight = useMediaQuery('(prefers-color-scheme: light)');
  const prefersLessMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { theme, motion } = state.settings;
  // Focus is always dark, so it can sit beside a book at night.
  const isLight = route.screen !== 'focus' && (theme === 'light' || (theme === 'system' && prefersLight));
  const isCalm = motion === 'calm' || prefersLessMotion;

  // Before painting, so the first frame already has the right look.
  useLayoutEffect(() => applyLook(isLight, isCalm), [isLight, isCalm]);
  useTilt(!isCalm);

  const index = indexLogs(state.logs);
  const lights: HabitLight[] = dueHabits(state, today).map((habit) => toLight(habit, today, index));
  // A habit's own page needs its planet, also on days it is not planned.
  const opened = route.screen === 'habit' && state.habits.find((habit) => habit.id === route.id);
  if (opened && !lights.some((light) => light.id === opened.id)) lights.push(toLight(opened, today, index));

  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would treat as a cleanup.
    window.scrollTo(0, 0);
  }, [route.screen, route.id]);

  useEffect(() => {
    // Asks the browser not to clear this data when the phone runs low on space.
    if (hasLogs) void navigator.storage?.persist?.();
  }, [hasLogs]);

  return (
    <>
      <World habits={lights} screen={route.screen} isCalm={isCalm} />
      <div className="relative mx-auto min-h-dvh w-full max-w-[430px]">
        <Screen route={route} state={state} today={today} />
      </div>
      <BottomBar state={state} screen={route.screen} />
    </>
  );
}

function toLight(habit: Habit, today: ISODate, index: LogIndex): HabitLight {
  const { done, ratio } = progressOn(habit, today, index);
  return { id: habit.id, color: habit.color, hasRing: habit.id === READING_ID, done, ratio };
}

interface ScreenProps {
  route: Route;
  state: AppState;
  today: ISODate;
}

function Screen({ route, state, today }: ScreenProps) {
  switch (route.screen) {
    case 'progress':
      return <ProgressScreen state={state} today={today} />;
    case 'focus':
      return <FocusMode state={state} habitId={route.id} />;
    case 'widget':
      return <WidgetScreen state={state} today={today} />;
    case 'settings':
      return <SettingsScreen state={state} />;
    case 'habit': {
      const habit = state.habits.find((item) => item.id === route.id);
      if (habit) return <HabitDetail key={habit.id} state={state} habit={habit} today={today} />;
      return <TodayScreen state={state} today={today} />;
    }
    default:
      return <TodayScreen state={state} today={today} />;
  }
}
