import { useEffect, useRef } from 'react';
import { pathTo } from '../hooks/useRoute';
import { buzz } from '../lib/alert';
import { addHabit, oneTap } from '../lib/changes';
import { COLOR_HEX } from '../lib/colors';
import { launchComet } from '../lib/comet';
import { formatDate } from '../lib/dates';
import { indexLogs, progressOn, READING_ID } from '../lib/habits';
import { MAX_IN_ORBIT, ORBIT, orbitSlot, planetRadius } from '../lib/orbit';
import { store } from '../lib/store';
import { worldBridge } from '../lib/worldBridge';
import type { AppState, Habit, HabitDraft, ISODate } from '../types';
import { Icon } from './icons';
import { DoneBadge, OrbitRing, PlanetImage } from './Planet';
import { useIsWorldReady, WorldAnchor } from './World';

interface SystemViewProps {
  state: AppState;
  today: ISODate;
  /** Habits planned for today, in order. */
  due: Habit[];
  /** Offered in the empty places until the user has habits of their own. */
  ideas: HabitDraft[];
  onNew: () => void;
}

/**
 * Today as a living system: every habit is a planet around the black hole, and
 * tapping a planet does the habit. The list below offers the same actions, so
 * these planets are left out for keyboards and screen readers.
 */
export function SystemView({ state, today, due, ideas, onNew }: SystemViewProps) {
  const ref = useRef<HTMLElement>(null);
  const isReady = useIsWorldReady();
  const index = indexLogs(state.logs);
  const done = due.filter((habit) => progressOn(habit, today, index).done).length;
  const inOrbit = due.slice(0, MAX_IN_ORBIT);
  const total = inOrbit.length + ideas.length;

  useEffect(() => {
    // The deck slides over this view, so the labels fade before it reaches them.
    const fade = () => {
      const shown = Math.max(0, 1 - window.scrollY / 130);
      ref.current!.style.opacity = String(shown);
      ref.current!.style.visibility = shown === 0 ? 'hidden' : 'visible';
    };
    fade();
    window.addEventListener('scroll', fade, { passive: true });
    return () => window.removeEventListener('scroll', fade);
  }, []);

  return (
    <section
      ref={ref}
      aria-label="Today"
      className="fixed inset-x-0 top-0 mx-auto flex h-(--hero) w-full max-w-[430px] flex-col pt-[env(safe-area-inset-top)]"
    >
      <header className="flex items-start justify-between px-5 pt-5">
        <div>
          <h1 className="display on-sky text-[3.4rem]">{headline(done, due.length)}</h1>
          <p className="on-sky mt-1.5 font-medium">
            {formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <button
          type="button"
          onClick={onNew}
          aria-label="New habit"
          className="press grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink"
        >
          <Icon name="plus" />
        </button>
      </header>

      <WorldAnchor
        fit="system"
        slots={total}
        role="img"
        aria-label={`Black hole with ${due.length} planets, ${done} lit`}
        className="relative min-h-0 flex-1"
      >
        {!isReady && (
          <img
            src="./planets/hole.webp"
            alt=""
            className="absolute top-1/2 left-1/2 w-[78%] -translate-1/2 mask-radial-from-40% mask-radial-to-72%"
          />
        )}
      </WorldAnchor>

      {/* Same box as the anchor above, kept apart because the anchor is announced as one picture. */}
      <div className="absolute inset-x-0 bottom-0" style={{ top: 'var(--system-top, 0)' }} ref={matchAnchor}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
          <ellipse
            cx="50"
            cy="50"
            rx={ORBIT.x * 100}
            ry={ORBIT.y * 100}
            fill="none"
            stroke="#dfe8ff"
            strokeOpacity="0.2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={worldBridge.poke}
          className="absolute top-1/2 left-1/2 size-28 -translate-1/2 rounded-full"
        />
        {inOrbit.map((habit, i) => (
          <HabitPlanet key={habit.id} {...{ state, today, habit, total, isReady }} index={i} />
        ))}
        {ideas.map((idea, i) => (
          <Slot key={idea.name} index={inOrbit.length + i} total={total} label={idea.name}>
            {(diameter) => (
              <button
                type="button"
                aria-label={`Add ${idea.name}`}
                onClick={() => store.dispatch(addHabit(idea, today))}
                className="press on-sky grid place-items-center rounded-full border-2 border-dashed border-star/55 bg-void/50"
                style={{ width: diameter, height: diameter }}
              >
                <Icon name="plus" />
              </button>
            )}
          </Slot>
        ))}
      </div>
    </section>
  );
}

/** Copies the anchor's top edge, whatever height the title above it takes. */
function matchAnchor(element: HTMLDivElement | null) {
  const anchor = element?.previousElementSibling as HTMLElement | null | undefined;
  if (!element || !anchor) return;
  const update = () => element.style.setProperty('--system-top', `${anchor.offsetTop}px`);
  update();
  const observer = new ResizeObserver(update);
  observer.observe(anchor);
  return () => observer.disconnect();
}

function headline(done: number, due: number) {
  if (due === 0) return 'Rest day';
  if (done === due) return 'All in orbit';
  if (done === 0) return 'Light it up';
  return `${due - done} to go`;
}

interface SlotProps {
  index: number;
  total: number;
  label: string;
  detail?: string | undefined;
  href?: string;
  children: (diameter: number) => React.ReactNode;
}

function Slot({ index, total, label, detail, href, children }: SlotProps) {
  const { x, y, size } = orbitSlot(index, total);
  const diameter = planetRadius(total) * size * 2 + 16;
  // Labels point away from the middle, so they never cover the disk.
  const isAbove = y < -0.3;
  const text = (
    <>
      <span className="line-clamp-2 text-[0.9375rem] leading-[1.1] font-semibold">{label}</span>
      {detail && <span className="block text-sm leading-tight text-star-dim tabular-nums">{detail}</span>}
    </>
  );
  return (
    <div
      className="absolute"
      style={{ left: `${50 + x * ORBIT.x * 100}%`, top: `${50 + y * ORBIT.y * 100}%` }}
    >
      <div className="absolute -translate-1/2">{children(diameter)}</div>
      <div
        className="on-sky absolute w-25 -translate-x-1/2 text-center"
        style={isAbove ? { bottom: diameter / 2 + 5 } : { top: diameter / 2 + 5 }}
      >
        {href ? (
          <a href={href} tabIndex={-1} className="block">
            {text}
          </a>
        ) : (
          text
        )}
      </div>
    </div>
  );
}

interface HabitPlanetProps {
  state: AppState;
  today: ISODate;
  habit: Habit;
  index: number;
  total: number;
  isReady: boolean;
}

function HabitPlanet({ state, today, habit, index, total, isReady }: HabitPlanetProps) {
  const progress = progressOn(habit, today, indexLogs(state.logs));
  const hasRing = habit.id === READING_ID;

  function tap(button: HTMLElement) {
    if (!store.dispatch(oneTap(state, habit, today))) return;
    buzz(progress.done ? 12 : [12, 30, 20]);
    if (!progress.done) launchComet(button, COLOR_HEX[habit.color]);
  }

  return (
    <div aria-hidden="true">
      <Slot
        index={index}
        total={total}
        label={habit.name}
        detail={habit.kind === 'binary' ? undefined : `${progress.amount} of ${progress.target}`}
        href={pathTo('habit', habit.id)}
      >
        {(diameter) => (
          <button
            type="button"
            tabIndex={-1}
            onClick={(event) => tap(event.currentTarget)}
            className="press relative grid place-items-center rounded-full"
            style={{ width: diameter, height: diameter }}
          >
            <OrbitRing ratio={progress.ratio} done={progress.done} color={habit.color} />
            {!isReady && (
              <PlanetImage
                color={habit.color}
                hasRing={hasRing}
                light={progress.ratio}
                className={hasRing ? 'w-full' : 'w-[76%]'}
              />
            )}
            {progress.done && <DoneBadge />}
          </button>
        )}
      </Slot>
    </div>
  );
}
