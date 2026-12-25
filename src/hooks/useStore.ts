import { useSyncExternalStore } from 'react';
import { store } from '../lib/store';

export const useAppState = () => useSyncExternalStore(store.subscribe, store.getState);
export const useNotice = () => useSyncExternalStore(store.subscribe, store.getNotice);
