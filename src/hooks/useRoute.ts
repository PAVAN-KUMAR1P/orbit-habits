import { useSyncExternalStore } from 'react';

const SCREENS = ['today', 'progress', 'focus', 'widget', 'settings', 'habit'] as const;
export type ScreenName = (typeof SCREENS)[number];

export interface Route {
  screen: ScreenName;
  id: string | null;
}

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

/** Addresses live after the "#", so the app works from any folder and the phone's back button works too. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const [name, id] = hash.replace(/^#\/?/, '').split('/');
  const screen = SCREENS.find((option) => option === name) ?? 'today';
  return { screen, id: id ? decodeURIComponent(id) : null };
}

export const pathTo = (screen: ScreenName, id?: string) =>
  `#/${screen}${id ? `/${encodeURIComponent(id)}` : ''}`;

export function goTo(screen: ScreenName, id?: string) {
  window.location.hash = pathTo(screen, id);
}
