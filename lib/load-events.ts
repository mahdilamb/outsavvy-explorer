import { cacheGet, cachePut } from "./cache";
import type { EventItem, EventSource } from "./types";

const CACHE_KEY = "events";
const EVENTS_JSON = "/data/events.json";

export interface LoadedEvents {
  events: EventItem[];
  source: EventSource;
  /** Epoch ms when the cached copy was written (undefined for network/bundled). */
  cachedAt?: number;
}

/**
 * Load events with a three-tier strategy:
 *   1. IndexedDB cache  → instant paint, works offline
 *   2. /data/events.json (generated at build time)
 *   3. the bundled fallback dataset passed from the server component
 */
export async function loadEvents(bundled: EventItem[]): Promise<LoadedEvents> {
  const cached = await cacheGet<EventItem[]>(CACHE_KEY);
  if (cached && Array.isArray(cached.value) && cached.value.length > 0) {
    // Refresh from the network in the background; the cache shows first.
    void refresh(bundled);
    return { events: cached.value, source: "indexeddb", cachedAt: cached.savedAt };
  }

  const refreshed = await refresh(bundled);
  if (refreshed) return refreshed;
  return { events: bundled, source: "bundled" };
}

async function refresh(bundled: EventItem[]): Promise<LoadedEvents | null> {
  try {
    const response = await fetch(EVENTS_JSON, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const events = (await response.json()) as EventItem[];
    if (!Array.isArray(events) || events.length === 0) throw new Error("empty payload");
    await cachePut(CACHE_KEY, events);
    return { events, source: "network" };
  } catch {
    return null;
  }
}
