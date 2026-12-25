import type { FocusModeKind, FocusSession } from '../types';
import { newId } from './habits';

export function startSession(
  habitId: string,
  mode: FocusModeKind,
  minutes: number,
  now: number,
): FocusSession {
  return {
    id: newId(),
    habitId,
    mode,
    targetSeconds: mode === 'countdown' ? minutes * 60 : null,
    startedAt: now,
    pausedAt: null,
    pausedMs: 0,
  };
}

/** Worked out from timestamps every time, so it is right after a reload or a locked screen. */
export function elapsedSeconds(session: FocusSession, now: number): number {
  const end = session.pausedAt ?? now;
  // Clamped because the device clock can be set back while a session runs.
  const seconds = Math.max(0, Math.floor((end - session.startedAt - session.pausedMs) / 1000));
  return session.targetSeconds === null ? seconds : Math.min(seconds, session.targetSeconds);
}

export const isComplete = (session: FocusSession, now: number): boolean =>
  session.targetSeconds !== null && elapsedSeconds(session, now) >= session.targetSeconds;

export const pause = (session: FocusSession, now: number): FocusSession =>
  session.pausedAt === null ? { ...session, pausedAt: now } : session;

export const resume = (session: FocusSession, now: number): FocusSession =>
  session.pausedAt === null
    ? session
    : {
        ...session,
        pausedAt: null,
        pausedMs: session.pausedMs + Math.max(0, now - session.pausedAt),
      };

export function formatClock(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${String(minutes).padStart(2, '0')}:${seconds}`;
}
