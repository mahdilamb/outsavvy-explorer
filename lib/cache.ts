/**
 * Minimal, dependency-free IndexedDB key/value store with typed values.
 * Used to cache the events payload so repeat visits render instantly
 * and the map still works offline.
 */

const DB_NAME = "outsavvy-explorer";
const STORE = "cache";
const VERSION = 1;

interface CachedEnvelope<T> {
  key: string;
  value: T;
  /** Epoch ms when the entry was written. */
  savedAt: number;
  /** Identifies the shape/content of `value` — mismatch means stale. */
  fingerprint?: string;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = run(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
    tx.oncomplete = () => db.close();
  });
}

export async function cacheGet<T>(key: string): Promise<CachedEnvelope<T> | null> {
  try {
    const envelope = await withStore<CachedEnvelope<T> | undefined>("readonly", (store) =>
      store.get(key) as IDBRequest<CachedEnvelope<T> | undefined>,
    );
    return envelope ?? null;
  } catch {
    return null; // private mode / quota errors: cache is best-effort
  }
}

export async function cachePut<T>(key: string, value: T, fingerprint?: string): Promise<void> {
  try {
    const envelope: CachedEnvelope<T> = { key, value, savedAt: Date.now(), fingerprint };
    await withStore("readwrite", (store) => store.put(envelope) as IDBRequest<IDBValidKey>);
  } catch {
    // ignore — the app degrades to the bundled dataset
  }
}
