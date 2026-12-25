import { useEffect, useRef } from 'react';
import { useNow } from '../hooks/useNow';
import { pathTo, type ScreenName } from '../hooks/useRoute';
import { useNotice } from '../hooks/useStore';
import { chime } from '../lib/alert';
import { COLOR_HEX } from '../lib/colors';
import { elapsedSeconds, formatClock, isComplete } from '../lib/focus';
import { store } from '../lib/store';
import type { AppState } from '../types';
import { Icon, type IconName } from './icons';

const TABS: { screen: ScreenName; label: string; icon: IconName }[] = [
  { screen: 'today', label: 'Today', icon: 'today' },
  { screen: 'progress', label: 'Progress', icon: 'progress' },
  { screen: 'focus', label: 'Focus', icon: 'timer' },
  { screen: 'widget', label: 'Quick view', icon: 'widget' },
  { screen: 'settings', label: 'Settings', icon: 'settings' },
];

const NOTICE_MS = 5000;

/** Everything in thumb reach: the running timer and the tabs. */
export function BottomBar({ state, screen }: { state: AppState; screen: ScreenName }) {
  const isFocusScreen = screen === 'focus';
  const active = TABS.findIndex((tab) => tab.screen === screen);
  return (
    <>
      <Notice />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto grid w-full max-w-[430px]">
        {!isFocusScreen && (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-linear-to-t from-surface from-45% to-transparent"
          />
        )}
        <FocusBar state={state} isHidden={isFocusScreen} />
        {!isFocusScreen && (
          <nav
            aria-label="Main"
            className="pointer-events-auto relative mx-3 border border-line bg-surface shadow-[0_-14px_34px_-8px_var(--color-surface)] mb-[max(0.75rem,env(safe-area-inset-bottom))] grid grid-cols-5 rounded-[1.75rem] px-1.5 pt-2 pb-1.5"
          >
            {active >= 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-1.5 -top-3 transition-transform duration-500 ease-settle"
                style={{ transform: `translateX(${active * 20}%)` }}
              >
                <span
                  className="block size-13 rounded-full bg-accent shadow-[0_0_26px_-4px_rgb(255_181_98/0.75)]"
                  style={{ marginLeft: 'calc(10% - 1.625rem)' }}
                />
              </span>
            )}
            {TABS.map((tab) => (
              <a
                key={tab.screen}
                href={pathTo(tab.screen)}
                aria-current={screen === tab.screen ? 'page' : undefined}
                className="group press relative flex min-h-14 flex-col items-center justify-end gap-1 rounded-2xl text-[0.875rem] font-medium text-muted aria-[current=page]:text-ink"
              >
                <span className="transition-[translate,color] duration-500 ease-settle group-aria-[current=page]:-translate-y-2.5 group-aria-[current=page]:text-on-accent">
                  <Icon name={tab.icon} />
                </span>
                {tab.label}
              </a>
            ))}
          </nav>
        )}
      </div>
    </>
  );
}

/** Shown at the top. At the bottom it would cover the buttons people tap next. */
function Notice() {
  const notice = useNotice();
  const id = notice?.id;

  useEffect(() => {
    if (id === undefined) return;
    const timer = window.setTimeout(() => store.dismissNotice(id), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [id]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-30 mx-auto w-full max-w-[430px] px-4"
    >
      {notice && (
        <div
          key={notice.id}
          className="animate-drop pointer-events-auto flex min-h-14 items-center justify-between gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-5 font-medium text-surface"
        >
          {notice.message}
          <button
            type="button"
            onClick={() => {
              store.dismissNotice(notice.id);
              notice.undo?.();
            }}
            className="press min-h-11 shrink-0 rounded-full px-4 font-semibold underline underline-offset-4"
          >
            {notice.undo ? 'Undo' : 'OK'}
          </button>
        </div>
      )}
    </div>
  );
}

/** Shows a running session on every other screen, and sounds the end of a countdown. */
function FocusBar({ state, isHidden }: { state: AppState; isHidden: boolean }) {
  const session = state.focus;
  const now = useNow(session !== null && session.pausedAt === null);
  const isDone = session !== null && isComplete(session, now);
  const previous = useRef({ id: session?.id, isDone });

  useEffect(() => {
    // Only when the end is reached while the app is open, not each time it opens afterwards.
    if (isDone && previous.current.id === session?.id && !previous.current.isDone) chime();
    previous.current = { id: session?.id, isDone };
  }, [isDone, session?.id]);

  const habit = state.habits.find((item) => item.id === session?.habitId);
  if (!session || !habit || isHidden) return null;

  const elapsed = elapsedSeconds(session, now);
  const shown = session.targetSeconds === null ? elapsed : session.targetSeconds - elapsed;

  return (
    <a
      href={pathTo('focus')}
      className="press pointer-events-auto mx-4 mb-6 flex min-h-14 items-center justify-between rounded-full px-5 font-semibold text-[#10131a]"
      style={{ background: COLOR_HEX[habit.color] }}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Icon name="timer" />
        <span className="truncate">{habit.name}</span>
      </span>
      <span className="tabular-nums">
        {isDone ? "Time's up" : `${session.pausedAt === null ? '' : 'Paused, '}${formatClock(shown)}`}
      </span>
    </a>
  );
}
