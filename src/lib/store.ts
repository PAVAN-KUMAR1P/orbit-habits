import type { AppState } from '../types';
import type { Change } from './changes';
import { browserStorage, parseSaved, saveRaw, STORAGE_KEY, type StorageLike } from './storage';

export interface Notice {
  id: number;
  message: string;
  undo?: () => void;
}

const TAP_GUARD_MS = 350;

const PROBLEMS = {
  damaged: 'Saved data could not be read, so the app started fresh. A copy is kept in Settings.',
  full: 'Not saved. Browser storage is full. Export a backup, then delete old habits.',
  blocked: 'This browser is blocking storage. Changes will be lost when you close the app.',
};

/**
 * localStorage is the source of truth. The state in memory is only a parsed
 * copy: every change re-reads the stored text first, so two open tabs never
 * overwrite each other.
 */
export function createStore(storage: StorageLike | null, clock: () => number = Date.now) {
  const listeners = new Set<() => void>();
  const lastTap = new Map<string, number>();

  let raw: string | null = null;
  let state: AppState;
  let notice: Notice | null = null;
  let noticeCount = 0;
  let isBlocked = storage === null;

  const emit = () => listeners.forEach((listener) => listener());

  function notify(message: string, undo?: () => void) {
    noticeCount += 1;
    notice = { id: noticeCount, message, ...(undo && { undo }) };
  }

  function readRaw(): string | null {
    if (isBlocked) return raw;
    try {
      return storage!.getItem(STORAGE_KEY);
    } catch {
      isBlocked = true;
      return raw;
    }
  }

  /** Picks up changes made outside this tab. Returns true if there were any. */
  function refresh(): boolean {
    const latest = readRaw();
    if (latest === raw) return false;
    const loaded = parseSaved(latest, storage);
    raw = latest;
    state = loaded.state;
    if (loaded.wasDamaged) notify(PROBLEMS.damaged);
    return true;
  }

  /** Returns false when the change did nothing or could not be saved. */
  function write(next: AppState): boolean {
    if (next === state) return false;
    const nextRaw = JSON.stringify(next);

    if (!isBlocked) {
      const result = saveRaw(nextRaw, storage);
      if (result === 'full') {
        notify(PROBLEMS.full);
        return false;
      }
      if (result === 'blocked') isBlocked = true;
    }
    raw = nextRaw;
    state = next;
    return true;
  }

  function dispatch(change: Change): boolean {
    if (change.tapKey) {
      const now = clock();
      const previous = lastTap.get(change.tapKey);
      if (previous !== undefined && Math.abs(now - previous) < TAP_GUARD_MS) return false;
      lastTap.set(change.tapKey, now);
    }

    refresh();
    const didChange = write(change.apply(state));
    if (didChange) {
      const { message, revert } = change;
      if (isBlocked) notify(PROBLEMS.blocked);
      else if (message) notify(message, revert && (() => dispatch({ apply: revert })));
    }
    emit();
    return didChange;
  }

  const loaded = parseSaved(readRaw(), storage);
  raw = readRaw();
  state = loaded.state;
  if (loaded.wasDamaged) notify(PROBLEMS.damaged);
  else if (isBlocked) notify(PROBLEMS.blocked);

  return {
    getState: () => state,
    getNotice: () => notice,
    dispatch,
    /** Shows a message that is not tied to a change. */
    announce(message: string) {
      notify(message);
      emit();
    },
    dismissNotice(id: number) {
      if (notice?.id !== id) return;
      notice = null;
      emit();
    },
    /** Call when another tab may have written. */
    sync() {
      if (refresh()) emit();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export type Store = ReturnType<typeof createStore>;

export const store: Store = createStore(browserStorage());

// Fires only for changes made by other tabs. A null key means storage was cleared.
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY || event.key === null) store.sync();
});
