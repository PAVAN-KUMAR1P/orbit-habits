import { COLOR_HEX } from '../lib/colors';
import type { HabitColor } from '../types';
import { Icon } from './icons';

interface PlanetImageProps {
  color: HabitColor;
  hasRing?: boolean;
  /** 0 is a sleeping world, 1 is fully lit. */
  light?: number;
  className?: string;
}

/** A portrait made by the same shader that draws the 3D planets, so lists cost no graphics power. */
export function PlanetImage({ color, hasRing = false, light = 1, className = '' }: PlanetImageProps) {
  return (
    <img
      src={`./planets/${hasRing ? 'reading' : color}.webp`}
      alt=""
      width={192}
      height={192}
      draggable={false}
      className={`transition-[filter] duration-700 ${className}`}
      style={{ filter: `brightness(${0.46 + light * 0.6}) saturate(${0.45 + light * 0.6})` }}
    />
  );
}

interface PlanetProps {
  color: HabitColor;
  hasRing?: boolean;
  /** 0 to 1. */
  ratio: number;
  done: boolean;
  size: number;
}

/** A planet inside its progress orbit. Decorative: the text beside it says the same. */
export function Planet({ color, hasRing = false, ratio, done, size }: PlanetProps) {
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden="true">
      <OrbitRing ratio={ratio} done={done} color={color} />
      <PlanetImage color={color} hasRing={hasRing} light={done ? 1 : ratio * 0.8} className={hasRing ? 'w-[92%]' : 'w-[68%]'} />
      {done && <DoneBadge />}
    </span>
  );
}

export function OrbitRing({ ratio, done, color }: { ratio: number; done: boolean; color: HabitColor }) {
  const length = 2 * Math.PI * 47;
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
      <circle cx="50" cy="50" r="47" fill="none" stroke="var(--color-edge)" strokeOpacity="0.42" strokeWidth="2" />
      {ratio > 0 && (
        <circle
          cx="50"
          cy="50"
          r="47"
          fill="none"
          stroke={done ? 'var(--color-done)' : COLOR_HEX[color]}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - Math.min(ratio, 1))}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      )}
    </svg>
  );
}

export function DoneBadge() {
  return (
    <span className="animate-pop absolute -right-0.5 -bottom-0.5 grid size-5.5 place-items-center rounded-full bg-done text-white">
      <Icon name="check" size={14} />
    </span>
  );
}
