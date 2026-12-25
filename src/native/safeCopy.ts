import { onSaved, STORAGE_KEY, type StorageLike } from '../lib/storage';

/** Counts saves, so that the newer of two copies can be told apart. */
export const COUNT_KEY = `${STORAGE_KEY}_saves`;

/** A small store that Android writes to disk right away. */
export interface Vault {
  read(): Promise<string | null>;
  write(text: string): Promise<void>;
}

interface Kept {
  saves: number;
  raw: string;
}

function parseKept(text: string | null): Kept | null {
  try {
    const kept = JSON.parse(text ?? 'null') as Partial<Kept> | null;
    return typeof kept?.saves === 'number' && typeof kept.raw === 'string' ? (kept as Kept) : null;
  } catch {
    return null;
  }
}

function isReadable(raw: string | null): boolean {
  try {
    return raw !== null && typeof JSON.parse(raw) === 'object';
  } catch {
    return false;
  }
}

/**
 * localStorage stays the source of truth. But Android's web view holds writes in
 * memory for a few seconds, and force-closing the app in that time would lose the
 * last taps. So every save also goes to the vault, and the vault wins on the next
 * start only if localStorage came back older or unreadable.
 *
 * Must finish before the store is created. Resolves to true if something was rescued.
 */
export async function keepSafeCopy(storage: StorageLike, vault: Vault): Promise<boolean> {
  const kept = parseKept(await vault.read().catch(() => null));
  let saves = Number(storage.getItem(COUNT_KEY)) || 0;
  let isRescued = false;

  if (kept && (kept.saves > saves || !isReadable(storage.getItem(STORAGE_KEY)))) {
    storage.setItem(STORAGE_KEY, kept.raw);
    isRescued = true;
  }
  saves = Math.max(saves, kept?.saves ?? 0);
  storage.setItem(COUNT_KEY, String(saves));

  onSaved((raw) => {
    saves += 1;
    try {
      storage.setItem(COUNT_KEY, String(saves));
    } catch {
      // Full. The vault still gets the newer number, so it wins if this write is lost.
    }
    void vault.write(JSON.stringify({ saves, raw } satisfies Kept)).catch(() => {});
  });
  return isRescued;
}
