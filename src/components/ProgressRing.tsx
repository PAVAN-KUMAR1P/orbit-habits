import type { ReactNode } from 'react';

interface ProgressRingProps {
  /** 0 to 1. */
  value: number;
  size: number | string;
  /** Out of a 100-unit wide drawing. */
  thickness?: number;
  color: string;
  trackColor?: string;
  /** Puts a small planet at the tip, so the ring reads as an orbit. */
  hasPlanet?: boolean;
  children?: ReactNode;
}

/** Decorative: the text inside or beside it says the same thing. */
export function ProgressRing({
  value,
  size,
  thickness = 8,
  color,
  trackColor = 'var(--color-raised)',
  hasPlanet = false,
  children,
}: ProgressRingProps) {
  const radius = 50 - thickness / 2;
  const length = 2 * Math.PI * radius;
  const shown = Math.min(Math.max(value, 0), 1);

  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90 overflow-visible" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} fill="none" stroke={trackColor} strokeWidth={thickness} />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - shown)}
          // A round cap would show a dot at zero.
          opacity={shown === 0 ? 0 : 1}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
        {hasPlanet && (
          <g
            className="origin-center transition-[rotate] duration-500 ease-out"
            style={{ rotate: `${shown * 360}deg` }}
          >
            <circle cx={50 + radius} cy="50" r="3.2" fill={color} stroke="var(--color-void)" strokeWidth="1.2" />
            <circle cx={50 + radius + 0.9} cy="49" r="0.9" fill="#fff" opacity="0.75" />
          </g>
        )}
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}
