import { describe, expect, it } from 'vitest';
import { elapsedSeconds, formatClock, isComplete, pause, resume, startSession } from './focus';

const START = Date.UTC(2026, 11, 25, 20, 0, 0);
const minutes = (count: number) => count * 60_000;

describe('focus timer', () => {
  it('keeps counting while the app is closed', () => {
    const saved = JSON.parse(JSON.stringify(startSession('reading', 'countdown', 25, START)));
    expect(elapsedSeconds(saved, START + minutes(10))).toBe(600);
  });

  it('leaves out every pause', () => {
    let session = startSession('reading', 'stopwatch', 0, START);
    session = resume(pause(session, START + minutes(5)), START + minutes(20));
    session = pause(session, START + minutes(30));
    // 5 minutes, then 10 more. Time after the last pause does not count.
    expect(elapsedSeconds(session, START + minutes(90))).toBe(15 * 60);
  });

  it('stops at the target when the phone was locked past the end', () => {
    const session = startSession('reading', 'countdown', 25, START);
    expect(isComplete(session, START + minutes(24))).toBe(false);
    expect(isComplete(session, START + minutes(300))).toBe(true);
    expect(elapsedSeconds(session, START + minutes(300))).toBe(25 * 60);
  });

  it('never goes negative if the clock is set back', () => {
    expect(elapsedSeconds(startSession('reading', 'stopwatch', 0, START), START - minutes(60))).toBe(0);
  });

  it('ignores a second pause or resume', () => {
    const paused = pause(startSession('reading', 'stopwatch', 0, START), START + minutes(1));
    expect(pause(paused, START + minutes(2))).toBe(paused);
    const running = resume(paused, START + minutes(3));
    expect(resume(running, START + minutes(4))).toBe(running);
  });

  it.each([
    [0, '00:00'],
    [65, '01:05'],
    [3600, '1:00:00'],
  ])('formats %i seconds as %s', (seconds, text) => expect(formatClock(seconds)).toBe(text));
});
