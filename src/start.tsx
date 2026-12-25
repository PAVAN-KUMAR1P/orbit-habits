import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { CrashScreen } from './components/CrashScreen';
import './index.css';
import { getWidgetSnapshot } from './lib/storage';
import { store } from './lib/store';
import { isAndroidApp } from './native/platform';
import type { WidgetSnapshot } from './types';

declare global {
  interface Window {
    /** Bridge for a native shell such as Capacitor. */
    habitTracker: { getWidgetSnapshot: () => WidgetSnapshot };
  }
}

window.habitTracker = { getWidgetSnapshot: () => getWidgetSnapshot(store.getState()) };

// Opened from its icon while a timer is running: go straight back to it.
if (!window.location.hash && store.getState().focus) window.location.replace('#/focus');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CrashScreen>
      <App />
    </CrashScreen>
  </StrictMode>,
);

if (isAndroidApp()) {
  void import('./native/android').then(({ handleBackButton }) => handleBackButton());
} else if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Not in the Android app: its files are already on the phone, and a saved copy could outlive an update.
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Not on https or localhost. The app works, but only while online.
    });
  });
}
