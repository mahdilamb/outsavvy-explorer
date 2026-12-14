import { cacheGet, cachePut } from "./cache";
import type { EventItem, EventSource } from "./types";

/** Bump when the EventItem shape changes — old caches are discarded. */
const CACHE_KEY = "events-v2";
const BUNDLED_FALLBACK_KEY = "events-bundled";

export interface LoadedEvents {
  events: EventItem[];
  source: EventSource;
  /** Epoch ms when the cached copy was written (undefined for bundled). */
  cachedAt?: number;
}

/** Cheap, stable-enough fingerprint of the bundled dataset. */
function fingerprintOf(events: EventItem[]): string {
  const first = events[0];
  const seed = `${events.length}|${first?.id ?? ""}|${first?.date ?? ""}|${events[events.length - 1]?.id ?? ""}`;
  let hash = 5381;
  for (let i = 0; i < seed.length; i++) hash = ((hash << 5) + hash + seed.charCodeAt(i)) | 0;
  return String(hash);
}

/**
 * Load events, IndexedDB-first:
 *   - cache hit with a matching dataset fingerprint → instant paint
 *   - cache miss / stale schema / mismatched dataset → the build-time
 *     bundled dataset, which is then cached for subsequent visits
 *   - IDB unavailable → bundled dataset, uncached
 */
export async function loadEvents(bundled: EventItem[]): Promise<LoadedEvents> {
  const fingerprint = fingerprintOf(bundled);

  const cached = await cacheGet<EventItem[]>(CACHE_KEY);
  if (cached && Array.isArray(cached.value) && cached.value.length > 0 && cached.fingerprint === fingerprint) {
    return { events: cached.value, source: "indexeddb", cachedAt: cached.savedAt };
  }

  // Fresh dataset (new build) — cache it under both keys so first visits
  // after a deploy skip straight to the cached copy next time.
  await cachePut(CACHE_KEY, bundled, fingerprint);
  await cachePut(BUNDLED_FALLBACK_KEY, bundled, fingerprint);
  return { events: bundled, source: "bundled" };
}
