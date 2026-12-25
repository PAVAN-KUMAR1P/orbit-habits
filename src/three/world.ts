import { OrthographicCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { orbitSlot, ORBIT, planetRadius } from '../lib/orbit';
import { worldBridge } from '../lib/worldBridge';
import type { HabitColor } from '../types';
import { createCosmos } from './cosmos';
import { createDust } from './dust';
import { createPlanet, type Planet } from './planets';
import { Spring } from './spring';

export interface HabitLight {
  id: string;
  color: HabitColor;
  hasRing: boolean;
  done: boolean;
  /** 0 to 1. */
  ratio: number;
}

export interface World {
  setHabits(habits: HabitLight[]): void;
  /** Flies to a tab. Fractions are places between two tabs. */
  flyTo(tab: number): void;
  /** Calm draws still pictures only when something changes. */
  setCalm(isCalm: boolean): void;
  dispose(): void;
}

/**
 * What an anchor on the page asks for:
 * `system`  the black hole with every habit in orbit
 * `distant` the same system, small and far away
 * `focus`   close to the hole, with the timer inside its shadow
 * `planet`  one habit's own world, close up
 */
type Fit = 'system' | 'distant' | 'focus' | 'planet';

interface HolePlace {
  x: number;
  y: number;
  unit: number;
  lean: number;
  roll: number;
  reach: number;
}
interface PlanetPlace {
  x: number;
  y: number;
  radius: number;
}

const FLIGHT_SECONDS = 1.25;
const MAX_PIXELS = 1_900_000;
/** The matter thrown from a planet needs this long to reach the hole. */
const FALL_SECONDS = 0.5;

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** One scene behind the whole app, measured in the page's own pixels. */
export function createWorld(container: HTMLElement, onLost: () => void): World {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  container.append(canvas);

  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 1, 0, -2000, 2000);
  const cosmos = createCosmos(renderer);
  const dust = createDust();
  scene.add(cosmos.mesh, dust.points);

  const tab = new Spring(0, 0, 26, 9.5);
  const tiltX = new Spring(0, 0, 22, 8.5);
  const tiltY = new Spring(0, 0, 22, 8.5);
  const speed = new Spring(0.15, 0.15, 5, 4);
  const heat = new Spring(0, 0, 14, 7);
  const jets = new Spring(0, 0, 5, 4);
  const flare = new Spring(0, 0, 10, 4.5);
  const springs = [tab, tiltX, tiltY, speed, heat, jets, flare];

  let habits: HabitLight[] = [];
  let planets: { planet: Planet; light: Spring; delay: number; place: PlanetPlace; from: PlanetPlace; key: string }[] = [];

  let isCalm = false;
  let clock = 40;
  let travelled = 0;
  let width = 1;
  let height = 1;
  let quality = Math.min(window.devicePixelRatio, 1.75);

  let anchor: HTMLElement | null = null;
  let hole: HolePlace = { x: 0, y: 0, unit: 0.1, lean: 1.4, roll: 0.24, reach: 6.6 };
  let holeFrom = hole;
  let flight = 1;
  /** Heat waits until the thrown matter has arrived. */
  let heatDelay = 0;
  let pendingFlare = 0;
  let hasState = false;

  const boxOf = (element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width, height: box.height };
  };
  const fitOf = (element: HTMLElement | null): Fit | null => (element?.dataset.fit as Fit | undefined) ?? null;
  /** 0 at the top of Today, 1 once the list covers the system. */
  const ride = () => clamp(window.scrollY / (height * 0.5), 0, 1);

  function holeTarget(): HolePlace {
    const fit = fitOf(anchor);
    if (!anchor || !fit) return { ...holeFrom, y: -height * 0.3, unit: 2 };
    const box = boxOf(anchor);
    switch (fit) {
      case 'system': {
        const down = ride();
        // Scrolling lifts the viewer over the disk, from its edge to its face.
        return { x: box.x, y: box.y - down * 50, unit: (box.width * 0.037) * (1 + down * 0.5), lean: 1.39 - down * 0.75, roll: 0.24, reach: 6.8 };
      }
      case 'focus':
        // The shadow is 2.6 units wide, so the timer sits inside true darkness.
        return { x: box.x, y: box.y, unit: box.width / 2 / 2.78, lean: 0.62, roll: 0.36, reach: 5.2 };
      case 'planet':
        return { x: width / 2 - Math.min(width, 430) * 0.33, y: box.y + box.height * 0.12, unit: 3.4, lean: 1.36, roll: 0.5, reach: 7 };
      default:
        return { x: box.x, y: box.y, unit: box.width / 17, lean: 1.34, roll: 0.3, reach: 7 };
    }
  }

  function planetTarget(index: number): PlanetPlace {
    const fit = fitOf(anchor);
    if (!anchor || !fit) return { x: width / 2, y: -80, radius: 0 };
    const box = boxOf(anchor);
    if (fit === 'planet') {
      const isShown = habits[index]?.id === anchor.dataset.planet;
      return isShown
        ? { x: box.x, y: box.y, radius: box.height / 2 }
        : { x: box.x + (index % 2 ? 1 : -1) * width, y: box.y - 60, radius: 0 };
    }
    if (fit === 'focus') {
      const angle = (index / Math.max(habits.length, 1)) * Math.PI * 2;
      return { x: box.x + Math.cos(angle) * width, y: box.y + Math.sin(angle) * height * 0.7, radius: 0 };
    }
    if (fit === 'distant') {
      const angle = (index / Math.max(habits.length, 1)) * Math.PI * 2 + clock * 0.12;
      return { x: box.x + Math.cos(angle) * box.width * 0.53, y: box.y + Math.sin(angle) * box.height * 0.34, radius: box.width * 0.028 };
    }
    const total = Math.max(Number(anchor.dataset.slots) || habits.length, 1);
    if (index >= total) return { x: box.x, y: box.y, radius: 0 };
    const slot = orbitSlot(index, total);
    const down = ride();
    return {
      x: box.x + slot.x * box.width * ORBIT.x * (1 + down * 0.6),
      y: box.y + slot.y * box.height * ORBIT.y * (1 - down * 0.2) - down * 50,
      radius: planetRadius(total) * slot.size * (1 - down * 0.35),
    };
  }

  function placeEverything(dt: number) {
    const current = worldBridge.getAnchor();
    if (current !== anchor) {
      const isFirst = anchor === null && !hasState;
      anchor = current;
      holeFrom = hole;
      for (const item of planets) item.from = item.place;
      flight = isCalm || isFirst ? 1 : 0;
    }
    flight = Math.min(1, flight + dt / FLIGHT_SECONDS);
    const t = easeInOut(flight);
    const arc = Math.sin(Math.PI * t);

    const to = holeTarget();
    hole = {
      x: mix(holeFrom.x, to.x, t),
      y: mix(holeFrom.y, to.y, t) - arc * 30,
      // Falls back into the distance half way.
      unit: mix(holeFrom.unit, to.unit, t) * (1 - arc * 0.35),
      lean: mix(holeFrom.lean, to.lean, t),
      roll: mix(holeFrom.roll, to.roll, t),
      reach: mix(holeFrom.reach, to.reach, t),
    };

    const sun = new Vector3();
    planets.forEach((item, i) => {
      const goal = planetTarget(i);
      item.place = {
        x: mix(item.from.x, goal.x, t),
        y: mix(item.from.y, goal.y, t),
        radius: mix(item.from.radius, goal.radius, t),
      };
      const isClose = fitOf(anchor) === 'planet';
      // Lit by the disk. Close up, the light comes a little from the front so more than a sliver shows.
      sun.set(hole.x - item.place.x, item.place.y - hole.y, isClose ? item.place.radius * 0.95 : item.place.radius * 1.9);
      item.planet.place(item.place.x, height - item.place.y, item.place.radius, sun.normalize());
    });
  }

  function draw(dt: number) {
    clock += dt;
    if (heatDelay > 0) {
      heatDelay -= dt;
      if (heatDelay <= 0) {
        flare.velocity += pendingFlare;
        pendingFlare = 0;
      }
    }
    const done = habits.filter((habit) => habit.done).length;
    const share = habits.length === 0 ? 0 : habits.reduce((sum, habit) => sum + habit.ratio, 0) / habits.length;
    const focusShare = worldBridge.getFocusShare();
    if (heatDelay <= 0) {
      heat.target = fitOf(anchor) === 'focus' && focusShare !== null ? 0.25 + focusShare * 0.75 : 0.12 + share * 0.88;
      jets.target = habits.length > 0 && done === habits.length && fitOf(anchor) !== 'focus' ? 1 : 0;
    }
    speed.target = worldBridge.isTravelling() ? 7 : 0.15;
    for (const spring of springs) spring.step(dt);
    travelled += (speed.value + Math.abs(tab.velocity) * 2.2) * dt;

    for (const item of planets) {
      if (item.delay > 0) item.delay -= dt;
      else item.light.step(dt);
      // A habit's own page shows its world by daylight, done or not.
      const least = fitOf(anchor) === 'planet' ? 0.72 : 0;
      item.planet.setLight(clamp(item.light.value, least, 1.15));
      item.planet.step(clock);
    }
    placeEverything(dt);

    cosmos.update({
      ...hole,
      lean: hole.lean + tiltY.value * 0.10 + (isCalm ? 0 : Math.sin(clock * 0.21) * 0.035),
      roll: hole.roll + tiltX.value * 0.08,
      heat: clamp(heat.value, 0, 1.2),
      flare: Math.max(flare.value, 0),
      jets: clamp(jets.value, 0, 1.1),
      heading: tab.value * 0.72 + tiltX.value * 0.05 + 0.4,
      pitch: -0.18 + tiltY.value * 0.035 + window.scrollY * 0.00012,
      clock,
    });
    dust.update(
      new Vector3(-tab.value * 6 - tiltX.value * 0.7 + 4000, window.scrollY * 0.004 + tiltY.value * 0.5 + 4000, travelled),
      clamp((speed.value - 0.6) / 7, 0, 1),
      new Vector3((hole.x - width / 2) / (height / 2), 1 - hole.y / (height / 2), (hole.unit * 2.7) / (height / 2)),
    );
    renderer.render(scene, camera);
  }

  // Loop
  let frameId = 0;
  let lastFrame = 0;
  let busyUntil = 0;
  let averageMs = 16;
  let measured = 0;
  const stayBusy = (ms: number) => (busyUntil = Math.max(busyUntil, performance.now() + ms));

  /** Full speed while something happens, half speed while space only drifts. */
  function frame(time: number) {
    frameId = requestAnimationFrame(frame);
    const isBusy =
      time < busyUntil ||
      flight < 1 ||
      heatDelay > 0 ||
      worldBridge.isTravelling() ||
      springs.some((spring) => !spring.isResting);
    const gap = time - lastFrame;
    if (!isBusy && gap < 32) return;
    lastFrame = time;
    draw(Math.min(gap / 1000, 0.05));
    if (isBusy) watchSpeed(gap);
  }

  /** Lowers the sharpness step by step on phones that cannot keep up. */
  function watchSpeed(gap: number) {
    if (gap > 250) return;
    averageMs = averageMs * 0.92 + gap * 0.08;
    measured += 1;
    if (measured < 30 || averageMs < 23 || quality <= 0.7) return;
    quality = Math.max(0.7, quality * 0.78);
    measured = 0;
    averageMs = 16;
    resize();
  }

  function start() {
    if (frameId || isCalm || document.hidden) return;
    lastFrame = performance.now();
    frameId = requestAnimationFrame(frame);
  }
  function stop() {
    cancelAnimationFrame(frameId);
    frameId = 0;
  }

  let stillId = 0;
  function drawStill() {
    if (!isCalm || stillId) return;
    stillId = requestAnimationFrame(() => {
      stillId = 0;
      heatDelay = 0;
      pendingFlare = 0;
      draw(0);
      for (const spring of [...springs, ...planets.map((item) => item.light)]) spring.snap();
      draw(0);
    });
  }

  function resize() {
    width = container.clientWidth;
    height = container.clientHeight;
    if (width === 0 || height === 0) return;
    const ratio = Math.min(quality, Math.sqrt(MAX_PIXELS / (width * height)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.right = width;
    camera.top = height;
    camera.updateProjectionMatrix();
    cosmos.resize(width, height, ratio);
    dust.resize(width / height, height, ratio);
    if (isCalm) drawStill();
    else draw(0);
  }

  function onPointerMove(event: PointerEvent) {
    if (isCalm) return;
    tiltX.target = (event.clientX / width) * 2 - 1;
    tiltY.target = (event.clientY / height) * 2 - 1;
  }
  // Tilting an Android phone looks around. iPhones would show a permission question, so they are left alone.
  function onOrientation(event: DeviceOrientationEvent) {
    if (isCalm || event.gamma === null || event.beta === null) return;
    tiltX.target = clamp(event.gamma / 28, -1, 1);
    tiltY.target = clamp((event.beta - 45) / 34, -1, 1);
  }
  const onScroll = () => (isCalm ? drawStill() : stayBusy(250));
  const onVisibility = () => (document.hidden ? stop() : start());
  const onContextLost = (event: Event) => {
    event.preventDefault();
    stop();
    onLost();
  };

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  const canUseOrientation =
    'DeviceOrientationEvent' in window && !('requestPermission' in (window.DeviceOrientationEvent as object));
  if (canUseOrientation) window.addEventListener('deviceorientation', onOrientation);
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onContextLost);
  const stopListening = [
    worldBridge.onPoke(() => {
      flare.velocity += 7;
      stayBusy(1500);
    }),
    worldBridge.onAnchor(drawStill),
  ];
  resize();
  start();

  return {
    setHabits(next) {
      const keys = next.map((habit) => `${habit.id}:${habit.color}:${habit.hasRing}`);
      if (keys.join() !== planets.map((item) => item.key).join()) {
        const old = new Map(planets.map((item) => [item.key, item]));
        planets = next.map((habit, i) => {
          const kept = old.get(keys[i]!);
          old.delete(keys[i]!);
          if (kept) return { ...kept, from: kept.place };
          const planet = createPlanet({ color: habit.color, hasRing: habit.hasRing }, i);
          scene.add(planet.group);
          // New worlds come out of the hole's direction and settle into orbit.
          const place = { x: hole.x, y: hole.y, radius: 0 };
          return { planet, light: new Spring(0, 0, 30, 9), delay: 0, place, from: place, key: keys[i]! };
        });
        for (const { planet } of old.values()) {
          scene.remove(planet.group);
          planet.dispose();
        }
        holeFrom = hole;
        // The very first system is simply there, taking over from the painted one.
        flight = isCalm || !hasState ? 1 : 0;
      }

      const before = habits;
      habits = next;
      const wasFull = before.length > 0 && before.every((habit) => habit.done);
      const isFull = next.length > 0 && next.every((habit) => habit.done);
      let gained = 0;
      next.forEach((habit, i) => {
        const previous = before.find((item) => item.id === habit.id);
        if (previous && habit.ratio > previous.ratio) gained += habit.ratio - previous.ratio;
        planets[i]!.light.target = habit.ratio;
        if (!hasState) planets[i]!.light.snap();
      });
      if (hasState && gained > 0) {
        heatDelay = FALL_SECONDS;
        pendingFlare = isFull && !wasFull ? 14 : 3 + gained * 4;
      }
      hasState = true;
      stayBusy(3000);
      drawStill();
    },
    flyTo(target) {
      tab.target = target;
      drawStill();
    },
    setCalm(next) {
      isCalm = next;
      if (isCalm) {
        stop();
        tiltX.target = 0;
        tiltY.target = 0;
        drawStill();
      } else {
        start();
      }
    },
    dispose() {
      stop();
      cancelAnimationFrame(stillId);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('deviceorientation', onOrientation);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      for (const remove of stopListening) remove();
      for (const { planet } of planets) planet.dispose();
      cosmos.dispose();
      dust.dispose();
      renderer.dispose();
      // Browsers allow only a few live contexts, so give this one back now.
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
