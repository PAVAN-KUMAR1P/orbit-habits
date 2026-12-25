import { afterEach, describe, expect, it } from 'vitest';
import { logAmount } from '../lib/changes';
import { READING_ID } from '../lib/habits';
import { onSaved, STORAGE_KEY } from '../lib/storage';
import { createStore } from '../lib/store';
import { memoryStorage, TODAY } from '../test/helpers';
import { COUNT_KEY, keepSafeCopy, type Vault } from './safeCopy';

function makeVault(initial: string | null = null): Vault & { text: string | null } {
  return {
    text: initial,
    async read() {
      return this.text;
    },
    async write(text) {
      this.text = text;
    },
  };
}

afterEach(() => onSaved(null));

const read = (minutes: number) => (store: ReturnType<typeof createStore>) =>
  store.dispatch(logAmount(store.getState().habits.find((habit) => habit.id === READING_ID)!, minutes, TODAY, 'quick'));
const minutesIn = (store: ReturnType<typeof createStore>) => store.getState().logs.map((log) => log.amount);

describe('the safe copy on Android', () => {
  it('brings back taps that localStorage lost in a force-close', async () => {
    const vault = makeVault();
    const disk = memoryStorage();
    await keepSafeCopy(disk, vault);
    let store = createStore(disk);
    read(5)(store);
    // What had reached the disk when Android killed the app: the first tap only.
    const onDisk = Object.fromEntries(disk.data);
    read(15)(store);

    const afterRestart = memoryStorage(onDisk);
    expect(await keepSafeCopy(afterRestart, vault)).toBe(true);
    store = createStore(afterRestart);
    expect(minutesIn(store)).toEqual([5, 15]);
  });

  it('leaves localStorage alone when it is just as new', async () => {
    const vault = makeVault();
    const disk = memoryStorage();
    await keepSafeCopy(disk, vault);
    read(5)(createStore(disk));
    const before = disk.data.get(STORAGE_KEY);
    expect(await keepSafeCopy(disk, vault)).toBe(false);
    expect(disk.data.get(STORAGE_KEY)).toBe(before);
  });

  it('keeps localStorage when the safe copy is the older one', async () => {
    const disk = memoryStorage({ [STORAGE_KEY]: '{"newer":true}', [COUNT_KEY]: '9' });
    expect(await keepSafeCopy(disk, makeVault(JSON.stringify({ saves: 8, raw: '{"older":true}' })))).toBe(false);
    expect(disk.data.get(STORAGE_KEY)).toBe('{"newer":true}');
  });

  it('replaces damaged or missing data', async () => {
    const vault = makeVault();
    const disk = memoryStorage();
    await keepSafeCopy(disk, vault);
    read(30)(createStore(disk));

    for (const damaged of [memoryStorage({ [STORAGE_KEY]: '{"version":1,"hab', [COUNT_KEY]: '1' }), memoryStorage()]) {
      expect(await keepSafeCopy(damaged, vault)).toBe(true);
      expect(minutesIn(createStore(damaged))).toEqual([30]);
    }
  });

  it('starts normally when the safe copy is empty, broken or unavailable', async () => {
    const failing: Vault = { read: () => Promise.reject(new Error('no')), write: () => Promise.reject(new Error('no')) };
    for (const vault of [makeVault(), makeVault('not json'), makeVault('{"saves":"x"}'), failing]) {
      const disk = memoryStorage();
      expect(await keepSafeCopy(disk, vault)).toBe(false);
      const store = createStore(disk);
      read(5)(store);
      expect(minutesIn(store)).toEqual([5]);
    }
  });
});
