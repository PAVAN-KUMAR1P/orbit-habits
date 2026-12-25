// Loaded only inside the Android app, so the website never downloads it.
import { KeepAwake } from '@capacitor-community/keep-awake';
import { App } from '@capacitor/app';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import { Share } from '@capacitor/share';
import { goTo } from '../hooks/useRoute';
import { browserStorage, STORAGE_KEY } from '../lib/storage';
import { keepSafeCopy } from './safeCopy';

/** Rescues the newest habits if needed, then copies every later save to Android's own storage. */
export async function protectHabits() {
  const storage = browserStorage();
  if (!storage) return;
  await keepSafeCopy(storage, {
    read: async () => (await Preferences.get({ key: STORAGE_KEY })).value,
    write: (value) => Preferences.set({ key: STORAGE_KEY, value }),
  });
}

/** The back button closes an open panel, then goes to Today, then leaves the app. */
export function handleBackButton() {
  void App.addListener('backButton', () => {
    const panels = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
    const panel = panels[panels.length - 1];
    if (panel) {
      panel.dispatchEvent(new Event('cancel', { cancelable: true }));
    } else if (window.location.hash && window.location.hash !== '#/today') {
      goTo('today');
    } else {
      void App.minimizeApp();
    }
  });
}

/** Apps cannot start a download, so a backup goes through the share sheet: Drive, Files, mail or a chat. */
export async function shareFile(text: string, fileName: string) {
  const { uri } = await Filesystem.writeFile({
    path: fileName,
    data: text,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  await Share.share({ title: fileName, files: [uri], dialogTitle: 'Save your backup' });
}

export const keepScreenOn = () => KeepAwake.keepAwake();
export const letScreenSleep = () => KeepAwake.allowSleep();
