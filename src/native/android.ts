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

/** Where backups land on the phone. Files here stay even if the app is removed. */
const BACKUP_FOLDER = 'Orbit';

/**
 * Apps cannot start a download. So a file is first saved to Documents/Orbit, and then
 * offered to other apps such as Drive or mail. Returns the place it was saved, or null
 * if Android refused and sharing was the only way out (Android 10 and older).
 */
export async function shareFile(text: string, fileName: string): Promise<string | null> {
  const file = { data: text, encoding: Encoding.UTF8, recursive: true };
  const savedTo = await Filesystem.writeFile({
    ...file,
    path: `${BACKUP_FOLDER}/${fileName}`,
    directory: Directory.Documents,
  }).then(
    () => `Documents/${BACKUP_FOLDER}`,
    () => null,
  );

  const { uri } = await Filesystem.writeFile({ ...file, path: fileName, directory: Directory.Cache });
  try {
    await Share.share({ title: fileName, files: [uri], dialogTitle: 'Send your backup somewhere safe' });
  } catch (error) {
    // Closed without choosing an app. That is fine once the file is on the phone.
    if (!savedTo) throw error;
  }
  return savedTo;
}

export const keepScreenOn = () => KeepAwake.keepAwake();
export const letScreenSleep = () => KeepAwake.allowSleep();
