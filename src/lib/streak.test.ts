import { describe, expect, it } from 'vitest';
import { logsFrom, makeHabit, makeLog, makeState, TODAY } from '../test/helpers';
import { setArchived } from './changes';
import { addDays } from './dates';
import { editHabit, indexLogs } from './habits';
import { getConsistency, getStreak } from './streak';

const streakOf = (pattern: string) =>
  getStreak(makeHabit({}, addDays(TODAY, 1 - pattern.length)), indexLogs(logsFrom(pattern)), TODAY);

describe('never miss twice', () => {
  it.each([
    ['xxxx', 4, 4, false, 'every day done'],
    ['xxx.', 3, 3, false, 'today is not over yet'],
    ['xx.x', 3, 3, false, 'one miss is forgiven and adds nothing'],
    ['xxx..', 3, 3, true, 'missed yesterday, today still open'],
    ['xxx...', 0, 3, false, 'two misses in a row reset it'],
    ['xx..x', 1, 2, false, 'starts again after a reset'],
    ['x.x.x', 3, 3, false, 'separate single misses are each forgiven'],
    ['....', 0, 0, false, 'never done'],
  ])('%s gives %i (best %i)', (pattern, current, best, onGrace) => {
    expect(streakOf(pattern)).toEqual({ current, best, onGrace });
  });

  it('skips days the habit was not planned for', () => {
    // Monday, Wednesday, Friday. Done Mon 21 and Wed 23, today is Fri 25.
    const habit = makeHabit({ days: [0, 2, 4] }, '2026-12-21');
    const index = indexLogs([makeLog('2026-12-21'), makeLog('2026-12-23')]);
    expect(getStreak(habit, index, TODAY)).toEqual({ current: 2, best: 2, onGrace: false });
  });

  it('needs the full target, not part of it', () => {
    const habit = makeHabit({ kind: 'duration', target: 30 }, addDays(TODAY, -1));
    const index = indexLogs([makeLog(addDays(TODAY, -1), 30), makeLog(TODAY, 29)]);
    expect(getStreak(habit, index, TODAY).current).toBe(1);
  });

  it('keeps old days when the target is raised', () => {
    const before = makeHabit({ kind: 'quantity', target: 5 }, addDays(TODAY, -3));
    const logs = [3, 2, 1].map((ago) => makeLog(addDays(TODAY, -ago), 5));
    const after = editHabit(before, { ...before, days: before.rules[0]!.days, target: 10 }, TODAY);
    expect(getStreak(after, indexLogs(logs), TODAY).current).toBe(3);
  });

  it('does not count archived days as missed', () => {
    const habit = makeHabit({}, addDays(TODAY, -20));
    const logs = [20, 19, 18].map((ago) => makeLog(addDays(TODAY, -ago)));
    let state = makeState([habit], logs);
    state = setArchived(state, habit, true, addDays(TODAY, -17)).apply(state);
    const archived = state.habits.find((item) => item.id === habit.id)!;
    state = setArchived(state, archived, false, TODAY).apply(state);
    const restored = state.habits.find((item) => item.id === habit.id)!;
    expect(getStreak(restored, indexLogs(logs), TODAY).current).toBe(3);
  });
});

describe('30 day consistency', () => {
  it('counts only the last 30 days', () => {
    // 40 days: 10 old misses, then 15 done and 15 missed.
    const pattern = '.'.repeat(10) + 'x.'.repeat(15);
    const habit = makeHabit({}, addDays(TODAY, -39));
    // Today is missed so far, so 29 days count: 15 done.
    expect(getConsistency(habit, indexLogs(logsFrom(pattern)), TODAY)).toBe(Math.round((15 / 29) * 100));
  });

  it('starts from the first day for a new habit', () => {
    expect(getConsistency(makeHabit({}, TODAY), indexLogs([makeLog(TODAY)]), TODAY)).toBe(100);
  });

  it('has no number before anything was due', () => {
    expect(getConsistency(makeHabit({}, TODAY), indexLogs([]), TODAY)).toBeNull();
  });
});
