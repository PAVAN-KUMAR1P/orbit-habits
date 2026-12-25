import { worldBridge } from './worldBridge';

const DOTS = 9;
const STEPS = 14;

/** Sends a glowing trail from a button into the black hole, linking the tap to what happens there. */
export function launchComet(from: Element, color: string) {
  if (document.documentElement.dataset.motion === 'calm' || !('animate' in from)) return;

  const start = from.getBoundingClientRect();
  const goal = worldBridge.getAnchor()?.getBoundingClientRect();
  const ax = start.left + start.width / 2;
  const ay = start.top + start.height / 2;
  // Scrolled out of view: leave through the top of the screen, in its direction.
  const bx = goal ? goal.left + goal.width / 2 : window.innerWidth / 2;
  const by = goal ? Math.max(goal.top + goal.height / 2, -40) : -40;
  // The path swings outward so it reads as a flight and not a straight line.
  const cx = (ax + bx) / 2 + (ax > bx ? 70 : -70);
  const cy = Math.min(ay, by) + Math.abs(ay - by) * 0.35;

  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;z-index:40;pointer-events:none;overflow:hidden';

  const flights = Array.from({ length: DOTS }, (_, i) => {
    const size = 17 - i * 1.5;
    const dot = document.createElement('div');
    dot.style.cssText = `position:absolute;left:${-size / 2}px;top:${-size / 2}px;width:${size}px;height:${size}px;border-radius:50%;opacity:0;background:${i === 0 ? '#fff' : color};box-shadow:0 0 ${size}px ${color}`;
    layer.append(dot);
    const frames = Array.from({ length: STEPS + 1 }, (_, step) => {
      const t = step / STEPS;
      const x = (1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t * t * bx;
      const y = (1 - t) ** 2 * ay + 2 * (1 - t) * t * cy + t * t * by;
      return {
        transform: `translate(${x}px, ${y}px) scale(${1 - t * 0.45})`,
        opacity: t === 1 ? 0 : (1 - i / DOTS) * 0.95,
      };
    });
    return dot.animate(frames, { duration: 520, delay: i * 18, easing: 'cubic-bezier(0.45, 0, 0.3, 1)' }).finished;
  });

  document.body.append(layer);
  void Promise.allSettled(flights).then(() => layer.remove());
}
