import { type ChangeEvent, useRef, useState } from 'react';
import { pathTo } from '../hooks/useRoute';
import { eraseEverything, importMerge, importReplace, updateSettings } from '../lib/changes';
import { today as currentDay } from '../lib/dates';
import { saveFile } from '../lib/download';
import { READING_ID } from '../lib/habits';
import { browserStorage, DAMAGED_KEY, DataError, exportBackup, mergeStates, parseBackup } from '../lib/storage';
import { store } from '../lib/store';
import { isAndroidApp } from '../native/platform';
import type { AppState, MotionChoice, ThemeChoice } from '../types';
import { Segmented } from './Segmented';
import { ScreenHeader } from './ScreenHeader';
import { Sheet } from './Sheet';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'Auto' },
];

const MOTIONS: { value: MotionChoice; label: string }[] = [
  { value: 'full', label: 'Moving' },
  { value: 'calm', label: 'Still' },
];

function readDamagedCopy(): string | null {
  try {
    return browserStorage()?.getItem(DAMAGED_KEY) ?? null;
  } catch {
    return null;
  }
}

export function SettingsScreen({ state }: { state: AppState }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<AppState | null>(null);
  const [problem, setProblem] = useState('');
  const [isErasing, setIsErasing] = useState(false);
  const [damagedCopy] = useState(readDamagedCopy);

  const archived = state.habits.filter((habit) => habit.archived);
  const lastExport = state.settings.lastExportAt;

  async function exportFile() {
    const { isSaved, folder } = await saveFile(exportBackup(state), `habit-tracker-${currentDay()}.json`);
    if (!isSaved) return;
    store.dispatch(updateSettings({ lastExportAt: new Date().toISOString() }));
    if (folder) store.announce(`Backup saved in ${folder}`);
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared so that choosing the same file again still counts as a change.
    event.target.value = '';
    if (!file) return;
    setProblem('');
    try {
      setIncoming(parseBackup(await file.text()));
    } catch (error) {
      setProblem(error instanceof DataError ? error.message : 'This file could not be opened.');
    }
  }

  return (
    <main>
      <ScreenHeader title="Settings" />
      <div className="hull arrive grid min-h-svh content-start gap-10 px-5 pt-7 pb-50">

      <section>
        <h2 className="heading mb-3">Deck</h2>
        <Segmented
          label="Deck"
          value={state.settings.theme}
          options={THEMES}
          onChange={(theme) => store.dispatch(updateSettings({ theme }))}
        />
        <p className="mt-3 text-muted">The sky always stays night.</p>
      </section>

      <section>
        <h2 className="heading mb-3">Motion</h2>
        <Segmented
          label="Motion"
          value={state.settings.motion}
          options={MOTIONS}
          onChange={(motion) => store.dispatch(updateSettings({ motion }))}
        />
        <p className="mt-3 text-muted">Still keeps the same look, stops the movement and saves battery.</p>
      </section>

      <section>
        <h2 className="heading">Your data</h2>
        <p className="mt-1 mb-4 text-muted">
          {isAndroidApp()
            ? 'Everything stays on this phone. Clearing the app’s data deletes your habits, so export a backup now and then.'
            : 'Everything stays in this browser. Clearing its site data deletes your habits, so export a backup now and then.'}
          {lastExport
            ? ` Last export: ${new Date(lastExport).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}.`
            : ' You have not exported yet.'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void exportFile()} className="press btn-primary">
            Export
          </button>
          <button type="button" onClick={() => fileInput.current?.click()} className="press btn-quiet min-h-14">
            Import
          </button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          aria-label="Backup file"
          onChange={chooseFile}
          className="sr-only"
          tabIndex={-1}
        />
        {problem && (
          <p role="alert" className="mt-3 text-danger">
            {problem}
          </p>
        )}
        {damagedCopy && (
          <button
            type="button"
            onClick={() => void saveFile(damagedCopy, 'habit-tracker-damaged.json')}
            className="press btn-quiet mt-2 w-full"
          >
            Save the unreadable copy
          </button>
        )}
      </section>

      {archived.length > 0 && (
        <section>
          <h2 className="heading">Archived habits</h2>
          <ul className="mt-2 divide-y divide-line">
            {archived.map((habit) => (
              <li key={habit.id}>
                <a href={pathTo('habit', habit.id)} className="flex min-h-12 items-center font-medium">
                  {habit.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!isAndroidApp() && (
        <section className="text-muted">
          <h2 className="heading mb-2 text-ink">Install on your phone</h2>
          <p>
            <strong className="text-ink">iPhone:</strong> in Safari, tap Share, then Add to Home Screen.
          </p>
          <p className="mt-1.5">
            <strong className="text-ink">Android:</strong> in Chrome, open the menu, then tap Add to Home screen.
          </p>
        </section>
      )}

      <button type="button" onClick={() => setIsErasing(true)} className="press btn-quiet text-danger">
        Erase everything
      </button>
      </div>

      {incoming && <ImportSheet state={state} incoming={incoming} onClose={() => setIncoming(null)} />}
      {isErasing && (
        <Sheet title="Erase everything?" onClose={() => setIsErasing(false)}>
          <p className="mb-5 text-muted">
            This deletes every habit and all history on this device. Export a backup first if you might want it back.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setIsErasing(false)} className="press btn-quiet min-h-14">
              Keep my data
            </button>
            <button
              type="button"
              onClick={() => {
                store.dispatch(eraseEverything(state));
                setIsErasing(false);
              }}
              className="press min-h-14 rounded-full bg-danger font-semibold text-surface"
            >
              Erase
            </button>
          </div>
        </Sheet>
      )}
    </main>
  );
}

function ImportSheet({ state, incoming, onClose }: { state: AppState; incoming: AppState; onClose: () => void }) {
  const merged = mergeStates(state, incoming);
  const newHabits = merged.habits.length - state.habits.length;
  const newLogs = merged.logs.length - state.logs.length;
  const ownHabits = incoming.habits.filter((habit) => habit.id !== READING_ID).length;

  return (
    <Sheet title="Import backup" onClose={onClose}>
      <p className="text-muted">
        This file has reading, {count(ownHabits, 'other habit')} and {count(incoming.logs.length, 'entry', 'entries')}.
      </p>
      <div className="mt-5 grid gap-2">
        <button
          type="button"
          onClick={() => {
            store.dispatch(importMerge(state, incoming));
            onClose();
          }}
          className="press btn-primary"
        >
          Add to what is here
        </button>
        <p className="mb-3 px-1 text-muted">
          {newHabits + newLogs === 0
            ? 'Everything in this file is already here.'
            : `Adds ${count(newHabits, 'habit')} and ${count(newLogs, 'entry', 'entries')}. Nothing is removed.`}
        </p>
        <button
          type="button"
          onClick={() => {
            store.dispatch(importReplace(state, incoming));
            onClose();
          }}
          className="press btn-quiet min-h-14"
        >
          Replace everything
        </button>
        <p className="px-1 text-muted">Deletes what is here and uses only the file.</p>
      </div>
    </Sheet>
  );
}

const count = (amount: number, one: string, many = `${one}s`) => `${amount} ${amount === 1 ? one : many}`;
