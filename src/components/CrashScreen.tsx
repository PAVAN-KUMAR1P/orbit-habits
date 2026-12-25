import { Component, type ReactNode } from 'react';
import { today } from '../lib/dates';
import { saveFile } from '../lib/download';
import { exportBackup } from '../lib/storage';
import { store } from '../lib/store';

/** Replaces a blank page if something breaks. The data is safe in storage, so offer a way to it. */
export class CrashScreen extends Component<{ children: ReactNode }, { hasCrashed: boolean }> {
  override state = { hasCrashed: false };

  static getDerivedStateFromError() {
    return { hasCrashed: true };
  }

  override render() {
    if (!this.state.hasCrashed) return this.props.children;
    return (
      <main className="mx-auto grid min-h-dvh max-w-[430px] content-center gap-4 p-6">
        <h1 className="display on-sky text-[3.4rem]">This screen stopped working</h1>
        <p className="on-sky">Your habits are still saved on this device. Reload to carry on.</p>
        <button
          type="button"
          onClick={() => {
            window.location.hash = '#/today';
            window.location.reload();
          }}
          className="press btn-primary"
        >
          Reload
        </button>
        <button
          type="button"
          onClick={() => void saveFile(exportBackup(store.getState()), `habit-tracker-${today()}.json`)}
          className="press btn-quiet"
        >
          Export a backup
        </button>
      </main>
    );
  }
}
