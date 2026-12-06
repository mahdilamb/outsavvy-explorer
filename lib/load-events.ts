import { cacheGet, cachePut } from "./cache";
import type { EventItem, EventSource } from "./types";

const CACHE_KEY = "events";

export interface LoadedEvents {
  events: EventItem[];
  source: EventSource;
  /** Epoch ms when the cached copy was written (undefined for bundled). */
  cachedAt?: number;
}

/**
 * Load events from IndexedDB only:
 *   - cache hit  → instant paint from the stored dataset
 *   - cache miss → the build-time bundled dataset, which is then cached
 *     for subsequent (incl. offline) visits. No network fetch at runtime.
 */
export async function loadEvents(bundled: EventItem[]): Promise<LoadedEvents> {
  const cached = await cacheGet<EventItem[]>(CACHE_KEY);
  if (cached && Array.isArray(cached.value) && cached.value.length > 0) {
    return { events: cached.value, source: "indexeddb", cachedAt: cached.savedAt };
  }
  await cachePut(CACHE_KEY, bundled);
  return { events: bundled, source: "bundled" };
}
