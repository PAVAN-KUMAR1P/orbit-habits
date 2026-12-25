import { type HTMLAttributes, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ScreenName } from '../hooks/useRoute';
import { worldBridge } from '../lib/worldBridge';
import type { HabitLight, World as WorldScene } from '../three/world';

export type { HabitLight };

/** Where each screen lies in space. A habit's own page is next to Progress. */
const PLACES: Record<ScreenName, number> = { today: 0, progress: 1, habit: 1.5, focus: 2, widget: 3, settings: 4 };

interface WorldProps {
  habits: HabitLight[];
  screen: ScreenName;
  isCalm: boolean;
}

/** The 3D space behind the app. It loads after the page is usable, and without WebGL the painted sky stays. */
export function World({ habits, screen, isCalm }: WorldProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [world, setWorld] = useState<WorldScene | null>(null);

  useEffect(() => {
    let created: WorldScene | null = null;
    let isCancelled = false;
    const giveUp = () => worldBridge.setReady(false);

    import('../three/world')
      .then(({ createWorld }) => {
        if (isCancelled) return;
        created = createWorld(containerRef.current!, giveUp);
        setWorld(created);
      })
      .catch(giveUp);

    return () => {
      isCancelled = true;
      created?.dispose();
      setWorld(null);
      worldBridge.setReady(false);
    };
  }, []);

  const habitsKey = JSON.stringify(habits);
  // Calm comes first, so that the first picture is already the right kind.
  useEffect(() => world?.setCalm(isCalm), [world, isCalm]);
  useEffect(() => world?.setHabits(JSON.parse(habitsKey)), [world, habitsKey]);
  useEffect(() => world?.flyTo(PLACES[screen]), [world, screen]);
  useEffect(() => {
    if (!world) return;
    // The painted planets stay until the real ones are on screen in the same places.
    const id = requestAnimationFrame(() => requestAnimationFrame(() => worldBridge.setReady(true)));
    return () => cancelAnimationFrame(id);
  }, [world]);

  return (
    <div aria-hidden="true" className="sky pointer-events-none fixed inset-x-0 top-0 h-lvh">
      <div ref={containerRef} className="absolute inset-0" />
    </div>
  );
}

export const useIsWorldReady = () => useSyncExternalStore(worldBridge.onReady, worldBridge.isReady);

interface WorldAnchorProps extends HTMLAttributes<HTMLDivElement> {
  /** See `Fit` in three/world.ts. */
  fit: 'system' | 'distant' | 'focus' | 'planet';
  /** Places on the orbit, for `system`. */
  slots?: number;
  /** Which habit, for `planet`. */
  planetId?: string;
}

/** The spot on a page where the black hole or a planet goes. Changing page makes it fly there. */
export function WorldAnchor({ fit, slots, planetId, children, ...rest }: WorldAnchorProps) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => worldBridge.setAnchor(ref.current!), []);
  return (
    <div ref={ref} data-fit={fit} data-slots={slots} data-planet={planetId} {...rest}>
      {children}
    </div>
  );
}
