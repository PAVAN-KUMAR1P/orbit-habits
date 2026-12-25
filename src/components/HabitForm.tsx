import { type FormEvent, type ReactNode, useState } from 'react';
import { addHabit, updateHabit } from '../lib/changes';
import { COLOR_HEX, COLOR_NAMES, TIME_LABELS } from '../lib/colors';
import { EVERY_DAY, isTimed, READING_ID, TIMES_OF_DAY } from '../lib/habits';
import { store } from '../lib/store';
import type { Habit, HabitColor, HabitDraft, HabitKind, ISODate } from '../types';
import { PlanetImage } from './Planet';
import { Sheet } from './Sheet';

const KINDS: { kind: HabitKind; label: string; target: number; unit: string }[] = [
  { kind: 'binary', label: 'Yes or no', target: 1, unit: '' },
  { kind: 'quantity', label: 'Amount', target: 8, unit: 'glasses' },
  { kind: 'duration', label: 'Time', target: 30, unit: 'min' },
];
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const COLORS = Object.keys(COLOR_HEX) as HabitColor[];

interface HabitFormProps {
  /** Leave out to add a new habit. */
  habit?: Habit;
  today: ISODate;
  onClose: () => void;
}

export function HabitForm({ habit, today, onClose }: HabitFormProps) {
  const rule = habit?.rules.findLast((item) => item.days.length > 0);
  const [draft, setDraft] = useState<Omit<HabitDraft, 'target'>>({
    name: habit?.name ?? '',
    kind: habit?.kind ?? 'binary',
    color: habit?.color ?? 'plum',
    timeOfDay: habit?.timeOfDay ?? 'morning',
    unit: habit?.unit ?? '',
    days: rule?.days ?? EVERY_DAY,
  });
  const [target, setTarget] = useState(String(rule?.target ?? 1));
  const [wasSubmitted, setWasSubmitted] = useState(false);

  const isBinary = draft.kind === 'binary';
  const usesTime = habit ? isTimed(habit) : draft.kind === 'duration';
  const problems = {
    name: draft.name.trim() ? '' : 'Give your habit a name.',
    target: Number(target) >= 1 ? '' : 'Enter 1 or more.',
    days: draft.days.length > 0 ? '' : 'Pick at least one day.',
  };

  const change = (fields: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...fields }));

  function toggleDay(day: number) {
    change({ days: EVERY_DAY.filter((item) => (item === day) !== draft.days.includes(item)) });
  }

  function save(event: FormEvent) {
    event.preventDefault();
    setWasSubmitted(true);
    if (problems.name || problems.target || problems.days) return;
    const complete: HabitDraft = { ...draft, name: draft.name.trim(), unit: draft.unit.trim(), target: Number(target) };
    store.dispatch(habit ? updateHabit(habit, complete, today) : addHabit(complete, today));
    onClose();
  }

  return (
    <Sheet title={habit ? 'Edit habit' : 'New habit'} onClose={onClose}>
      <form onSubmit={save} noValidate className="grid gap-6">
        <Field label="Name" problem={wasSubmitted ? problems.name : ''}>
          <input
            className="field"
            value={draft.name}
            maxLength={60}
            autoComplete="off"
            placeholder="Morning walk"
            aria-invalid={wasSubmitted && Boolean(problems.name)}
            onChange={(event) => change({ name: event.target.value })}
          />
        </Field>

        {!habit && (
          <Group legend="How do you track it?">
            <div className="grid grid-cols-3 gap-2">
              {KINDS.map((option) => (
                <Pill
                  key={option.kind}
                  name="kind"
                  isChecked={draft.kind === option.kind}
                  onChoose={() => {
                    change({ kind: option.kind, unit: option.unit });
                    setTarget(String(option.target));
                  }}
                >
                  {option.label}
                </Pill>
              ))}
            </div>
          </Group>
        )}

        {!isBinary && (
          <div className="grid grid-cols-2 gap-3">
            <Field label={usesTime ? 'Minutes a day' : 'Daily target'} problem={wasSubmitted ? problems.target : ''}>
              <input
                className="field"
                value={target}
                inputMode="numeric"
                maxLength={4}
                aria-invalid={wasSubmitted && Boolean(problems.target)}
                onChange={(event) => setTarget(event.target.value.replace(/\D/g, ''))}
              />
            </Field>
            {!usesTime && (
              <Field label="Unit">
                <input
                  className="field"
                  value={draft.unit}
                  maxLength={20}
                  onChange={(event) => change({ unit: event.target.value })}
                />
              </Field>
            )}
          </div>
        )}

        {habit?.id !== READING_ID && (
          <Group legend="Time of day">
            <div className="grid grid-cols-2 gap-2">
              {TIMES_OF_DAY.map((time) => (
                <Pill
                  key={time}
                  name="time"
                  isChecked={draft.timeOfDay === time}
                  onChoose={() => change({ timeOfDay: time })}
                >
                  {TIME_LABELS[time]}
                </Pill>
              ))}
            </div>
          </Group>
        )}

        <Group legend="Days" problem={wasSubmitted ? problems.days : ''}>
          <div className="grid grid-cols-7 gap-1.5">
            {EVERY_DAY.map((day) => (
              <button
                key={day}
                type="button"
                aria-label={DAY_NAMES[day]}
                aria-pressed={draft.days.includes(day)}
                onClick={() => toggleDay(day)}
                className="press min-h-12 rounded-full bg-raised font-semibold aria-pressed:bg-accent aria-pressed:text-on-accent"
              >
                {DAY_LETTERS[day]}
              </button>
            ))}
          </div>
        </Group>

        <Group legend={`Planet: ${COLOR_NAMES[draft.color].toLowerCase()}`}>
          <div className="grid grid-cols-7 gap-1">
            {COLORS.map((color) => (
              <label
                key={color}
                className="press grid aspect-square cursor-pointer place-items-center rounded-full border-3 border-transparent p-0.5 has-checked:border-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
              >
                <input
                  type="radio"
                  name="color"
                  className="sr-only"
                  aria-label={COLOR_NAMES[color]}
                  checked={draft.color === color}
                  onChange={() => change({ color })}
                />
                <PlanetImage color={color} light={draft.color === color ? 1 : 0.6} />
              </label>
            ))}
          </div>
        </Group>

        <button type="submit" className="press btn-primary">
          {habit ? 'Save changes' : 'Add habit'}
        </button>
      </form>
    </Sheet>
  );
}

function Problem({ children }: { children: string }) {
  return (
    <span role="alert" className="text-danger">
      {children}
    </span>
  );
}

function Field({ label, problem, children }: { label: string; problem?: string; children: ReactNode }) {
  return (
    <label className="grid content-start gap-2 text-muted">
      {label}
      {children}
      {problem && <Problem>{problem}</Problem>}
    </label>
  );
}

function Group({ legend, problem, children }: { legend: string; problem?: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-muted">{legend}</legend>
      {children}
      {problem && <Problem>{problem}</Problem>}
    </fieldset>
  );
}

interface PillProps {
  name: string;
  isChecked: boolean;
  onChoose: () => void;
  children: ReactNode;
}

export function Pill({ name, isChecked, onChoose, children }: PillProps) {
  return (
    <label className="press grid min-h-12 cursor-pointer place-items-center rounded-full bg-raised px-3 text-center font-semibold has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
      <input type="radio" name={name} checked={isChecked} onChange={onChoose} className="sr-only" />
      {children}
    </label>
  );
}
