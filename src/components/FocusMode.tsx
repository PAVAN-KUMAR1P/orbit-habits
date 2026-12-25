import { type FormEvent, useEffect, useState } from 'react';
import { useNow } from '../hooks/useNow';
import { goTo } from '../hooks/useRoute';
import { buzz, unlockSound } from '../lib/alert';
import { discardFocus, finishFocus, setFocus, updateFocus } from '../lib/changes';
import { elapsedSeconds, formatClock, isComplete, pause, resume, startSession } from '../lib/focus';
import { isTimed, READING_ID } from '../lib/habits';
import { store } from '../lib/store';
import { worldBridge } from '../lib/worldBridge';
import { isAndroidApp } from '../native/platform';
import type { AppState, FocusModeKind, FocusSession, Habit } from '../types';
import CometDial from '../vendor/react-bits/CometDial';
import { Icon } from './icons';
import { NoteFields } from './NoteFields';
import { PlanetImage } from './Planet';
import { ProgressRing } from './ProgressRing';
import { Segmented } from './Segmented';
import { Sheet } from './Sheet';
import { WorldAnchor } from './World';

const PRESETS = [25, 45];
const MIN_MINUTES = 5;
const MAX_MINUTES = 120;

const MODES: { value: FocusModeKind; label: string }[] = [
  { value: 'countdown', label: 'Countdown' },
  { value: 'stopwatch', label: 'Stopwatch' },
];

/** The black hole's shadow fills this square. Sized to leave room for the controls on short phones. */
const shadowSize = () => Math.round(Math.min(window.innerWidth * 0.76, window.innerHeight * 0.38, 320));

/**
 * Close to the black hole. The timer sits inside its shadow, the one place in
 * the sky that is truly dark, and the disk around it grows as time passes.
 */
export function FocusMode({ state, habitId }: { state: AppState; habitId: string | null }) {
  const session = state.focus;
  const habit = session && state.habits.find((item) => item.id === session.habitId);

  return (
    <main className="fixed inset-0 z-20 flex justify-center overflow-y-auto">
      <div className="flex min-h-full w-full max-w-[430px] flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => goTo('today')}
            aria-label={session ? 'Hide timer and keep it running' : 'Close focus mode'}
            className="press grid size-12 shrink-0 place-items-center rounded-full bg-surface"
          >
            <Icon name={session ? 'down' : 'close'} />
          </button>
          <h1 className="on-sky heading truncate">{session && habit ? habit.name : 'Focus'}</h1>
        </div>
        {session && habit ? (
          <Running key={session.id} session={session} habit={habit} lastBook={state.settings.lastBook} />
        ) : (
          <Setup state={state} habitId={habitId} />
        )}
      </div>
    </main>
  );
}

function Setup({ state, habitId }: { state: AppState; habitId: string | null }) {
  const habits = state.habits.filter((habit) => isTimed(habit) && !habit.archived);
  const [selected, setSelected] = useState(
    habits.some((habit) => habit.id === habitId) ? habitId! : (habits[0]?.id ?? READING_ID),
  );
  const [mode, setMode] = useState<FocusModeKind>('countdown');
  const [minutes, setMinutes] = useState(PRESETS[0]!);
  const size = shadowSize();

  function start(event: FormEvent) {
    event.preventDefault();
    unlockSound();
    buzz();
    store.dispatch(setFocus(startSession(selected, mode, minutes, Date.now())));
  }

  return (
    <form onSubmit={start} className="flex flex-1 flex-col justify-between gap-5 pt-4">
      <WorldAnchor
        fit="focus"
        className="mx-auto my-auto grid shrink-0 place-items-center"
        style={{ width: size, height: size }}
      >
        {mode === 'countdown' ? (
          <CometDial
            label="Length in minutes"
            unit="min"
            value={minutes}
            min={MIN_MINUTES}
            max={MAX_MINUTES}
            step={5}
            size={Math.round(size * 0.84)}
            accent="#ffb562"
            ink="#eef2fb"
            onChange={setMinutes}
          />
        ) : (
          <p className="text-center">
            <span className="display on-sky block text-[4.6rem] tabular-nums">00:00</span>
            <span className="text-star-dim">counts up until you stop</span>
          </p>
        )}
      </WorldAnchor>

      <div className="hull -mx-5 -mb-[max(1.5rem,env(safe-area-inset-bottom))] grid gap-4 px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <Segmented label="Timer" value={mode} options={MODES} onChange={setMode} />

        {mode === 'countdown' && (
          <div className="flex gap-2">
            {PRESETS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={minutes === value}
                onClick={() => setMinutes(value)}
                className="press btn-quiet flex-1 aria-pressed:outline-2 aria-pressed:outline-accent"
              >
                {value} min
              </button>
            ))}
            <p className="grid flex-1 place-items-center text-center leading-tight text-muted">or turn the dial</p>
          </div>
        )}

        <fieldset>
          <legend className="sr-only">What are you doing?</legend>
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none]">
            {habits.map((habit) => (
              <label
                key={habit.id}
                className="press flex min-h-13 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-raised py-1 pr-5 pl-2 font-semibold has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
              >
                <input
                  type="radio"
                  name="habit"
                  checked={selected === habit.id}
                  onChange={() => setSelected(habit.id)}
                  className="sr-only"
                />
                <PlanetImage color={habit.color} hasRing={habit.id === READING_ID} className="size-9" />
                {habit.name}
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit" className="press btn-primary min-h-16 text-xl">
          Start
        </button>
      </div>
    </form>
  );
}

function Running({ session, habit, lastBook }: { session: FocusSession; habit: Habit; lastBook: string }) {
  const isPaused = session.pausedAt !== null;
  const now = useNow(!isPaused);
  const [isLogging, setIsLogging] = useState(false);
  const size = shadowSize();

  const elapsed = elapsedSeconds(session, now);
  const isDone = isComplete(session, now);
  const isCountdown = session.targetSeconds !== null;
  const shown = isCountdown ? session.targetSeconds! - elapsed : elapsed;
  // A stopwatch has no end, so its ring goes round once an hour.
  const ratio = isCountdown ? elapsed / session.targetSeconds! : (elapsed % 3600) / 3600;

  useWakeLock(!isPaused && !isDone);

  const isTravelling = !isPaused && !isDone;
  useEffect(() => {
    worldBridge.setTravelling(isTravelling);
    return () => worldBridge.setTravelling(false);
  }, [isTravelling]);

  useEffect(() => worldBridge.setFocusShare(ratio), [ratio]);
  useEffect(() => () => worldBridge.setFocusShare(null), []);

  function togglePause() {
    buzz();
    store.dispatch(
      updateFocus(session.id, (current) => (isPaused ? resume(current, Date.now()) : pause(current, Date.now()))),
    );
  }

  function openLog() {
    buzz();
    // Time spent writing the note should not count.
    store.dispatch(updateFocus(session.id, (current) => pause(current, Date.now())));
    setIsLogging(true);
  }

  const status = isDone ? "Time's up" : isPaused ? 'Paused' : isCountdown ? 'left' : 'so far';

  return (
    <div className="flex flex-1 flex-col items-center justify-between gap-6 pt-4">
      <WorldAnchor fit="focus" className="my-auto" style={{ width: size, height: size }}>
        <ProgressRing value={ratio} size={size} thickness={2.6} color="#ffd9a6" trackColor="rgb(255 255 255 / 0.1)" hasPlanet>
          <p role="timer" className="display on-sky text-[clamp(4.4rem,23vw,6rem)] tabular-nums">
            {formatClock(shown)}
          </p>
          <p className="mt-1 text-lg text-star-dim">{status}</p>
        </ProgressRing>
      </WorldAnchor>

      <div className="grid w-full gap-3">
        <div className={`grid gap-3 ${isDone ? '' : 'grid-cols-[1fr_1.5fr]'}`}>
          {!isDone && (
            <button
              type="button"
              onClick={togglePause}
              className="press flex min-h-16 items-center justify-center gap-2 rounded-full bg-surface text-lg font-semibold"
            >
              <Icon name={isPaused ? 'play' : 'pause'} />
              {isPaused ? 'Resume' : 'Pause'}
            </button>
          )}
          <button type="button" onClick={openLog} className="press btn-primary min-h-16">
            Finish &amp; Log
          </button>
        </div>
        <button
          type="button"
          onClick={() => store.dispatch(discardFocus(session))}
          className="press btn-quiet bg-surface text-muted"
        >
          Discard session
        </button>
      </div>

      {isLogging && (
        <LogSheet
          session={session}
          habit={habit}
          seconds={elapsed}
          lastBook={lastBook}
          onClose={() => {
            setIsLogging(false);
            if (!isDone) store.dispatch(updateFocus(session.id, (current) => resume(current, Date.now())));
          }}
        />
      )}
    </div>
  );
}

interface LogSheetProps {
  session: FocusSession;
  habit: Habit;
  seconds: number;
  lastBook: string;
  onClose: () => void;
}

function LogSheet({ session, habit, seconds, lastBook, onClose }: LogSheetProps) {
  // Editable, because it is easy to forget a running stopwatch.
  const [minutes, setMinutes] = useState(() => String(Math.max(1, Math.round(seconds / 60))));
  const [book, setBook] = useState(lastBook);
  const [pages, setPages] = useState('');
  const amount = Number(minutes);
  const isValid = amount >= 1 && amount <= 1440;

  function save(event: FormEvent) {
    event.preventDefault();
    if (!isValid) return;
    const note = habit.kind === 'reading' ? { book, pages: Number(pages) } : {};
    if (store.dispatch(finishFocus(session, habit, amount, note))) buzz([20, 40, 20]);
    goTo('today');
  }

  return (
    <Sheet title="Nice work" onClose={onClose}>
      <form onSubmit={save} className="grid gap-5">
        <label className="grid gap-1.5 text-muted">
          Minutes to log
          <input
            className="field"
            value={minutes}
            inputMode="numeric"
            maxLength={4}
            aria-invalid={!isValid}
            onChange={(event) => setMinutes(event.target.value.replace(/\D/g, ''))}
          />
        </label>
        {habit.kind === 'reading' && (
          <NoteFields book={book} pages={pages} onBook={setBook} onPages={setPages} />
        )}
        <button
          type="submit"
          disabled={!isValid}
          className="press btn-primary disabled:opacity-40"
        >
          {isValid ? `Log ${amount} min` : 'Enter 1 or more minutes'}
        </button>
      </form>
    </Sheet>
  );
}

/** Keeps the screen on during a session. The timer is correct without it. */
function useWakeLock(isActive: boolean) {
  useEffect(() => {
    if (!isActive) return;
    if (isAndroidApp()) {
      const android = import('../native/android');
      void android.then(({ keepScreenOn }) => keepScreenOn());
      return () => void android.then(({ letScreenSleep }) => letScreenSleep());
    }
    if (!('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let isCancelled = false;

    async function acquire() {
      if (document.visibilityState !== 'visible') return;
      try {
        const acquired = await navigator.wakeLock.request('screen');
        if (isCancelled) void acquired.release();
        else lock = acquired;
      } catch {
        // Refused in battery saver mode.
      }
    }

    void acquire();
    // The browser drops the lock whenever the app goes to the background.
    document.addEventListener('visibilitychange', acquire);
    return () => {
      isCancelled = true;
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release();
    };
  }, [isActive]);
}
