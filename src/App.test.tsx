import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { exportBackup, STORAGE_KEY } from './lib/storage';
import { makeHabit, makeLog, makeState, TODAY } from './test/helpers';
import type { AppState } from './types';

const saved = (): AppState => JSON.parse(localStorage.getItem(STORAGE_KEY)!);
const readingToday = () => screen.getByRole('progressbar', { name: 'Reading today' }).getAttribute('aria-valuenow');

/** Loads every module again, as a real page reload does. Only localStorage survives. */
async function openApp(hash?: string) {
  cleanup();
  if (hash !== undefined) window.location.hash = hash;
  vi.resetModules();
  const { App } = await import('./App');
  await act(async () => {
    render(<App />);
  });
}

async function goTo(hash: string) {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date(2026, 11, 25, 20, 0, 0) });
});
const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
const pass = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

describe('the whole app', () => {
  it('carries a focus session from start, through a reload, to the card and the widget', async () => {
    await openApp('#/focus');
    await user.click(screen.getByRole('button', { name: 'Start' }));
    expect(saved().focus?.startedAt).toBeTypeOf('number');

    await pass(10 * 60_000);
    await openApp();
    expect(screen.getByRole('timer').textContent).toMatch(/^(15:00|14:5\d)$/);

    await pass(20 * 60_000);
    expect(screen.getByText("Time's up")).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Finish & Log' }));
    await user.type(screen.getByLabelText('Book (optional)'), 'Dune');
    await user.click(screen.getByRole('button', { name: 'Log 25 min' }));
    await goTo('#/today');

    expect(readingToday()).toBe('25');
    expect(saved().logs).toMatchObject([{ amount: 25, source: 'focus', note: { book: 'Dune' } }]);

    await goTo('#/widget');
    const widget = screen.getByRole('region', { name: 'Compact widget' });
    expect(within(widget).getByText('25')).toBeTruthy();
    await user.click(within(widget).getByRole('button', { name: 'Add 15 min to Reading' }));
    await goTo('#/today');
    expect(readingToday()).toBe('30');
    expect(saved().logs).toHaveLength(2);
  });

  it('starts a fresh day at midnight without a reload', async () => {
    vi.setSystemTime(new Date(2026, 11, 25, 23, 59, 30));
    await openApp('#/today');
    await user.click(screen.getByRole('button', { name: 'Add 30 minutes of reading' }));
    expect(readingToday()).toBe('30');

    await pass(60_000);
    expect(readingToday()).toBe('0');
    expect(screen.getByText(/December 26|26 December/)).toBeTruthy();
    expect(screen.getByText('1 day streak')).toBeTruthy();
  });

  it('counts a rapid double tap once, and undoes it', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(makeState([makeHabit()])));
    await openApp('#/today');
    const button = screen.getByRole('button', { name: 'Walk' });
    await act(async () => {
      button.click();
      button.click();
    });
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(saved().logs).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('button', { name: 'Walk' }).getAttribute('aria-pressed')).toBe('false');
    expect(saved().logs).toHaveLength(0);
  });

  it('opens with damaged data and says so', async () => {
    localStorage.setItem(STORAGE_KEY, '{"version":1,"habits":[{"id"');
    await openApp('#/today');
    expect(screen.getByRole('status').textContent).toMatch(/could not be read/);
    expect(readingToday()).toBe('0');
  });

  it('adds a habit, and explains a missing name', async () => {
    await openApp('#/today');
    await user.click(screen.getByRole('button', { name: 'Add habit' }));
    const dialog = screen.getByRole('dialog', { name: 'New habit' });
    await user.click(within(dialog).getByRole('button', { name: 'Add habit' }));
    expect(within(dialog).getByRole('alert').textContent).toBe('Give your habit a name.');

    await user.type(within(dialog).getByLabelText(/^Name/), 'Evening walk');
    await user.click(within(dialog).getByRole('button', { name: 'Add habit' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Evening walk' })).toBeTruthy();
  });

  it('imports a backup, refuses a wrong file, and can undo', async () => {
    await openApp('#/today');
    await user.click(screen.getByRole('button', { name: 'Add 15 minutes of reading' }));
    await goTo('#/settings');
    const input = screen.getByLabelText('Backup file');

    await user.upload(input, new File(['oops'], 'photo.json', { type: 'application/json' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/not a backup/);

    const backup = exportBackup(makeState([makeHabit()], [makeLog(TODAY)]));
    await user.upload(input, new File([backup], 'backup.json', { type: 'application/json' }));
    await user.click(await screen.findByRole('button', { name: 'Add to what is here' }));
    expect(saved().logs).toHaveLength(2);
    expect(saved().habits.map((habit) => habit.name)).toEqual(['Reading', 'Walk']);

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(saved().logs).toHaveLength(1);
    expect(saved().habits).toHaveLength(1);
  });
});
