import RubberSegment from '../vendor/react-bits/RubberSegment';

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** One of a few choices. The thumb stretches toward the finger and can be dragged. */
export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <RubberSegment
      aria-label={label}
      items={options}
      value={value}
      onChange={(next: string) => onChange(next as T)}
      equalSlots
      size="lg"
      radius={26}
      inset={4}
      trackColor="var(--color-raised)"
      thumbColor="var(--color-accent)"
      textColor="var(--color-ink)"
      activeTextColor="var(--color-on-accent)"
      className="w-full [--rs-font:16.5px]! [--rs-h:52px]!"
    />
  );
}
